import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { createPendingContent, processContentAsync } from '@/lib/content/processor';
import { detectContentType } from '@/lib/content/detector';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { logContentCreation } from '@/lib/backup/logger';
import { and, eq, desc, or, ne } from 'drizzle-orm';

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const formData = await req.formData();
        const content = formData.get('content') as string | null;
        const file = formData.get('file') as File | null;
        const typeHint = formData.get('typeHint') as string | null;

        if (!content && !file) {
            return NextResponse.json({ error: 'Content or file required' }, { status: 400 });
        }

        // Detect content type
        const contentType = detectContentType(content || '', file, typeHint);

        // Input for processing
        const input = {
            userId,
            content,
            file,
            contentType,
            typeHint: typeHint || undefined,
            source: 'manual',
        };

        // Create item immediately with pending status
        const item = await createPendingContent(input);

        // Log content creation for backup (fire-and-forget)
        logContentCreation(item);

        // Start background processing (fire-and-forget)
        // Note: In production, you'd use a proper queue (Upstash, Bull, etc.)
        processContentAsync(item.id, input).catch(err => {
            console.error('Background processing failed:', err);
        });

        return NextResponse.json({
            success: true,
            id: item.id,
            status: 'pending',
            message: 'Content added! Processing in background...',
        });
    } catch (error) {
        console.error('Error adding content:', error);
        return NextResponse.json(
            {
                error: 'Failed to add content',
                details: error instanceof Error ? error.message : 'Unknown error occurred',
            },
            { status: 500 }
        );
    }
}

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const type = searchParams.get('type');
        const limit = parseInt(searchParams.get('limit') || '50');
        const offset = parseInt(searchParams.get('offset') || '0');
        const includeProcessing = searchParams.get('includeProcessing') === 'true';

        // Build where conditions
        const conditions = [
            eq(contentItems.userId, userId),
            eq(contentItems.consumed, false),
            eq(contentItems.archived, false),
        ];

        if (type) {
            conditions.push(eq(contentItems.type, type));
        }

        // By default, only show complete items unless includeProcessing is true
        if (!includeProcessing) {
            conditions.push(eq(contentItems.processingStatus, 'complete'));
        }

        const items = await db.query.contentItems.findMany({
            where: and(...conditions),
            orderBy: [desc(contentItems.createdAt)],
            limit,
            offset,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        // Also get processing items count
        const processingItems = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                ne(contentItems.processingStatus, 'complete'),
                ne(contentItems.processingStatus, 'error')
            ),
            orderBy: [desc(contentItems.createdAt)],
        });

        return NextResponse.json({
            items,
            processingCount: processingItems.length,
            processingItems: processingItems.map(item => ({
                id: item.id,
                title: item.title,
                status: item.processingStatus,
                error: item.processingError,
            })),
        });
    } catch (error) {
        console.error('Error fetching content:', error);
        return NextResponse.json(
            { error: 'Failed to fetch content' },
            { status: 500 }
        );
    }
}
