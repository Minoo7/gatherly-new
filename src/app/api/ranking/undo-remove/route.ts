import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems, deletedItems, contentItemsTags, contentItemsCategories } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const undoRemoveSchema = z.object({
    deletedItemId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { deletedItemId } = undoRemoveSchema.parse(body);

        // Find by primary key (direct ID lookup)
        const deletedItem = await db.query.deletedItems.findFirst({
            where: and(
                eq(deletedItems.id, deletedItemId),
                eq(deletedItems.userId, userId)
            ),
        });

        if (!deletedItem) {
            return NextResponse.json({ error: 'Item not found in trash. It may have been permanently deleted.' }, { status: 404 });
        }

        const originalData = deletedItem.originalData as any;
        const { tags: _t, categories: _c, ...restData } = originalData;
        const contentItemData = { ...restData };

        // Convert date strings back to Date objects for Drizzle
        if (contentItemData.createdAt) contentItemData.createdAt = new Date(contentItemData.createdAt);
        if (contentItemData.updatedAt) contentItemData.updatedAt = new Date(contentItemData.updatedAt);
        if (contentItemData.lastCompared) contentItemData.lastCompared = new Date(contentItemData.lastCompared);
        if (contentItemData.consumedAt) contentItemData.consumedAt = new Date(contentItemData.consumedAt);
        if (contentItemData.topTierSince) contentItemData.topTierSince = new Date(contentItemData.topTierSince);
        if (contentItemData.archivedAt) contentItemData.archivedAt = new Date(contentItemData.archivedAt);
        if (contentItemData.lastSynced) contentItemData.lastSynced = new Date(contentItemData.lastSynced);

        // Restore content item
        await db.insert(contentItems).values(contentItemData).onConflictDoUpdate({
            target: contentItems.id,
            set: contentItemData,
        });

        // Restore relations (simplified from previous restore route logic)
        // ... (copying logic from api/trash/[id]/restore/route.ts)
        const relatedTags = originalData.tags || [];
        const relatedCategories = originalData.categories || [];

        if (relatedTags.length > 0) {
            for (const tagRel of relatedTags) {
                if (tagRel.tagId) {
                    await db.insert(contentItemsTags).values({
                        contentItemId: contentItemData.id,
                        tagId: tagRel.tagId,
                    }).onConflictDoNothing();
                }
            }
        }

        if (relatedCategories.length > 0) {
            for (const catRel of relatedCategories) {
                if (catRel.categoryId) {
                    await db.insert(contentItemsCategories).values({
                        contentItemId: contentItemData.id,
                        categoryId: catRel.categoryId,
                    }).onConflictDoNothing();
                }
            }
        }

        // Remove from deleted items
        await db.delete(deletedItems).where(eq(deletedItems.id, deletedItem.id));

        return NextResponse.json({
            success: true,
            contentItemId: contentItemData.id,
        });
    } catch (error) {
        console.error('Error undoing removal:', error);
        return NextResponse.json(
            { error: 'Failed to undo removal' },
            { status: 500 }
        );
    }
}
