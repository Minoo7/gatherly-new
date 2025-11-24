import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { processContent } from '@/lib/content/processor';
import { detectContentType } from '@/lib/content/detector';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { and, eq, desc } from 'drizzle-orm';
import { EmbeddingError } from '@/lib/ai/embeddings';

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

        // Process content (async but in same request for MVP)
        const result = await processContent({
            userId,
            content,
            file,
            contentType,
            typeHint: typeHint || undefined,
            source: 'manual',
        });

        return NextResponse.json({
            success: true,
            id: result.id,
            message: 'Content processed successfully',
        });
    } catch (error) {
        console.error('Error processing content:', error);

        // Handle specific error types
        if (error instanceof EmbeddingError) {
            return NextResponse.json(
                {
                    error: error.message,
                    details: error.instructions,
                    type: 'configuration_error',
                },
                { status: 503 } // Service Unavailable
            );
        }

        // Generic error
        return NextResponse.json(
            {
                error: 'Failed to process content',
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

        const items = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                type ? eq(contentItems.type, type) : undefined,
                eq(contentItems.consumed, false)
            ),
            orderBy: [desc(contentItems.createdAt)],
            limit,
            offset,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        return NextResponse.json({ items });
    } catch (error) {
        console.error('Error fetching content:', error);
        return NextResponse.json(
            { error: 'Failed to fetch content' },
            { status: 500 }
        );
    }
}
