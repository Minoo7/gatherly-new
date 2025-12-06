import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems, deletedItems, contentItemsTags, contentItemsCategories, tags, categories } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        console.log(`[Restore] Attempting to restore deleted item: ${id} for user ${userId}`);

        // Fetch the deleted item
        const deletedItem = await db.query.deletedItems.findFirst({
            where: and(
                eq(deletedItems.id, id),
                eq(deletedItems.userId, userId)
            ),
        });

        if (!deletedItem) {
            return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        }

        const originalData = deletedItem.originalData as any;

        // Extract relations
        const relatedTags = originalData.tags || [];
        const relatedCategories = originalData.categories || [];

        // Prepare content item data (exclude relations)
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
        // We use onConflictDoUpdate to handle cases where ID might somehow exist (unlikely if deleted correctly)
        // or just insert. Since it was deleted, insert should work.
        await db.insert(contentItems).values(contentItemData).onConflictDoUpdate({
            target: contentItems.id,
            set: contentItemData,
        });

        // Restore Tags
        if (relatedTags.length > 0) {
            for (const tagRel of relatedTags) {
                // Ensure tag exists (it should, unless deleted separately, but let's be safe)
                // Actually tagRel structure depends on how it was fetched. 
                // In api/content/[id]/route.ts, it was fetched with: tags: { with: { tag: true } }
                // So tagRel is: { contentItemId: ..., tagId: ..., tag: { id: ..., name: ... } }
                // We just need to link contentItemId and tagId.
                if (tagRel.tagId) {
                    await db.insert(contentItemsTags).values({
                        contentItemId: contentItemData.id,
                        tagId: tagRel.tagId,
                    }).onConflictDoNothing();
                }
            }
        }

        // Restore Categories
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
        await db.delete(deletedItems).where(eq(deletedItems.id, id));

        return NextResponse.json({ success: true, contentItemId: contentItemData.id });
    } catch (error) {
        console.error('Error restoring item:', error);
        return NextResponse.json(
            { error: 'Failed to restore item' },
            { status: 500 }
        );
    }
}
