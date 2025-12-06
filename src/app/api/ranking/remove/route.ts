import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems, deletedItems } from '@/lib/db/schema';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { z } from 'zod';

const removeSchema = z.object({
    contentItemId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { contentItemId } = removeSchema.parse(body);

        // Verify item exists and belongs to user
        const item = await db.query.contentItems.findFirst({
            where: and(
                eq(contentItems.id, contentItemId),
                eq(contentItems.userId, userId),
            ),
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        if (!item) {
            return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        }

        // Move to trash (save original data)
        const [deletedItem] = await db.insert(deletedItems).values({
            userId,
            originalData: item,
        }).returning({ id: deletedItems.id });

        // Delete the content item (cascades will handle related tables)
        await db.delete(contentItems).where(eq(contentItems.id, contentItemId));

        // Enforce 30-item cap (FIFO)
        const allDeletedItems = await db.query.deletedItems.findMany({
            where: eq(deletedItems.userId, userId),
            orderBy: [desc(deletedItems.deletedAt)],
        });

        let permanentlyDeletedCount = 0;
        if (allDeletedItems.length > 30) {
            // Keep the newest 30, delete the rest
            const itemsToDelete = allDeletedItems.slice(30);
            const idsToDelete = itemsToDelete.map(i => i.id);
            if (idsToDelete.length > 0) {
                await db.delete(deletedItems).where(inArray(deletedItems.id, idsToDelete));
                permanentlyDeletedCount = idsToDelete.length;
            }
        }

        return NextResponse.json({
            success: true,
            contentItemId, // Return original ID to consistent with prev API
            deletedItemId: deletedItem.id, // Return new trash ID for undo
            permanentlyDeleted: permanentlyDeletedCount,
        });
    } catch (error) {
        console.error('Error removing item from ranking:', error);
        return NextResponse.json(
            { error: 'Failed to remove item' },
            { status: 500 }
        );
    }
}
