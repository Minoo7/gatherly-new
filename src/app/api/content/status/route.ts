import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { and, eq, ne } from 'drizzle-orm';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const itemId = searchParams.get('id');

        if (itemId) {
            // Get status for a specific item
            const item = await db.query.contentItems.findFirst({
                where: and(
                    eq(contentItems.id, itemId),
                    eq(contentItems.userId, userId)
                ),
                with: {
                    tags: { with: { tag: true } },
                    categories: { with: { category: true } },
                },
            });

            if (!item) {
                return NextResponse.json({ error: 'Item not found' }, { status: 404 });
            }

            return NextResponse.json({
                id: item.id,
                title: item.title,
                summary: item.summary,
                status: item.processingStatus,
                error: item.processingError,
                isComplete: item.processingStatus === 'complete',
                isError: item.processingStatus === 'error',
                item: item.processingStatus === 'complete' ? item : null,
            });
        }

        // Get all processing items
        const processingItems = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                ne(contentItems.processingStatus, 'complete'),
                ne(contentItems.processingStatus, 'error')
            ),
            columns: {
                id: true,
                title: true,
                summary: true,
                processingStatus: true,
                processingError: true,
                createdAt: true,
            },
        });

        return NextResponse.json({
            processing: processingItems,
            count: processingItems.length,
        });
    } catch (error) {
        console.error('Error fetching status:', error);
        return NextResponse.json(
            { error: 'Failed to fetch status' },
            { status: 500 }
        );
    }
}
