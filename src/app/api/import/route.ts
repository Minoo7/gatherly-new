import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { logContentCreation } from '@/lib/backup/logger';
import { and, eq } from 'drizzle-orm';

// Define types for the import format
interface ImportItem {
    sourceId: string;
    url: string;
    title: string;
    content: string;
    type: string;
    timestamp: string;
    thumbnailUrl: string | null;
    metadata: Record<string, any>;
}

interface ImportData {
    version: string;
    source: string;
    exportedAt: string;
    items: ImportItem[];
}

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const data = await req.json() as ImportData;

        if (!data.items || !Array.isArray(data.items)) {
            return NextResponse.json({ error: 'Invalid import format' }, { status: 400 });
        }

        const platformSource = data.source;
        let importedCount = 0;
        let skippedCount = 0;

        // Process items in batches to avoid overwhelming the DB
        // For now, we'll just loop. In a real prod env, we might want to use a queue.
        for (const item of data.items) {
            // Check if item already exists
            const existing = await db.query.contentItems.findFirst({
                where: and(
                    eq(contentItems.userId, userId),
                    eq(contentItems.platformSource, platformSource),
                    eq(contentItems.platformId, item.sourceId)
                ),
            });

            if (existing) {
                skippedCount++;
                continue;
            }

            // Map content type
            let contentType = 'article'; // default
            if (item.type === 'video') contentType = 'video';
            else if (item.type === 'image') contentType = 'image';
            else if (item.type === 'link') contentType = 'link';
            else if (item.type === 'text') contentType = 'text';

            // Insert item
            // Note: We are skipping embedding and AI categorization here to prevent timeouts.
            // These should be handled by a background job or processed lazily.
            const [newItem] = await db.insert(contentItems).values({
                userId,
                type: contentType,
                source: 'import', // General source is import
                title: item.title || 'Untitled',
                summary: item.content || '', // Use content as summary/description
                rawContent: item.content || '',
                url: item.url,
                thumbnailUrl: item.thumbnailUrl,
                metadata: item.metadata || {},
                platformId: item.sourceId,
                platformSource: platformSource,
                createdAt: new Date(item.timestamp), // Use original timestamp
                consumed: false,
            }).returning();

            logContentCreation(newItem);

            importedCount++;
        }

        return NextResponse.json({
            success: true,
            message: `Imported ${importedCount} items, skipped ${skippedCount} duplicates.`,
            importedCount,
            skippedCount,
        });

    } catch (error) {
        console.error('Import error:', error);
        return NextResponse.json(
            { error: 'Failed to import content' },
            { status: 500 }
        );
    }
}
