import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems, deletedItems, tags, categories, contentItemsTags, contentItemsCategories } from '@/lib/db/schema';
import { and, eq, desc, inArray } from 'drizzle-orm';

// Helper function to create slug from name
function slugify(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

// Helper function to sync tags
async function syncTags(itemId: string, tagNames: string[]) {
    // Delete existing tag links
    await db.delete(contentItemsTags).where(eq(contentItemsTags.contentItemId, itemId));

    if (!tagNames.length) return;

    for (const tagName of tagNames) {
        const slug = slugify(tagName);

        // Upsert tag
        let existingTag = await db.query.tags.findFirst({
            where: eq(tags.slug, slug),
        });

        let tagId: string;
        if (existingTag) {
            tagId = existingTag.id;
        } else {
            const [newTag] = await db.insert(tags).values({
                name: tagName,
                slug,
            }).returning();
            tagId = newTag.id;
        }

        // Link tag to content item
        await db.insert(contentItemsTags).values({
            contentItemId: itemId,
            tagId,
        }).onConflictDoNothing();
    }
}

// Helper function to sync categories
async function syncCategories(itemId: string, categoryNames: string[]) {
    // Delete existing category links
    await db.delete(contentItemsCategories).where(eq(contentItemsCategories.contentItemId, itemId));

    if (!categoryNames.length) return;

    for (const categoryName of categoryNames) {
        const slug = slugify(categoryName);

        // Upsert category
        let existingCategory = await db.query.categories.findFirst({
            where: eq(categories.slug, slug),
        });

        let categoryId: string;
        if (existingCategory) {
            categoryId = existingCategory.id;
        } else {
            const [newCategory] = await db.insert(categories).values({
                name: categoryName,
                slug,
                path: [slug],
            }).returning();
            categoryId = newCategory.id;
        }

        // Link category to content item
        await db.insert(contentItemsCategories).values({
            contentItemId: itemId,
            categoryId,
        }).onConflictDoNothing();
    }
}

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;

        const item = await db.query.contentItems.findFirst({
            where: and(
                eq(contentItems.id, id),
                eq(contentItems.userId, userId)
            ),
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        if (!item) {
            return NextResponse.json({ error: 'Content not found' }, { status: 404 });
        }

        return NextResponse.json({ item });
    } catch (error) {
        console.error('Error fetching content:', error);
        return NextResponse.json(
            { error: 'Failed to fetch content' },
            { status: 500 }
        );
    }
}

export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        const body = await req.json();

        // Verify the content item belongs to the user
        const item = await db.query.contentItems.findFirst({
            where: and(
                eq(contentItems.id, id),
                eq(contentItems.userId, userId)
            ),
        });

        if (!item) {
            return NextResponse.json({ error: 'Content not found' }, { status: 404 });
        }

        // Build updates object
        const updates: Record<string, any> = {
            updatedAt: new Date(),
        };

        // Handle consumed status
        if (body.consumed !== undefined) {
            updates.consumed = body.consumed;
            if (body.consumed) {
                updates.consumedAt = new Date();
            }
        }

        // Handle title update
        if (body.title !== undefined) {
            updates.title = body.title;
        }

        // Handle summary update
        if (body.summary !== undefined) {
            updates.summary = body.summary;
        }

        // Handle type update
        if (body.type !== undefined) {
            updates.type = body.type;
        }

        // Handle URL update
        if (body.url !== undefined) {
            updates.url = body.url;
        }

        // Update the content item
        await db
            .update(contentItems)
            .set(updates)
            .where(eq(contentItems.id, id));

        // Handle tags update (array of tag names)
        if (body.tags !== undefined) {
            await syncTags(id, body.tags);
        }

        // Handle categories update (array of category names)
        if (body.categories !== undefined) {
            await syncCategories(id, body.categories);
        }

        // Fetch updated item with relations
        const updatedItem = await db.query.contentItems.findFirst({
            where: eq(contentItems.id, id),
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        return NextResponse.json({ success: true, item: updatedItem });
    } catch (error) {
        console.error('Error updating content:', error);
        return NextResponse.json(
            { error: 'Failed to update content' },
            { status: 500 }
        );
    }
}

export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;

        // Fetch the content item with all relations
        const item = await db.query.contentItems.findFirst({
            where: and(
                eq(contentItems.id, id),
                eq(contentItems.userId, userId)
            ),
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        if (!item) {
            return NextResponse.json({ error: 'Content not found' }, { status: 404 });
        }

        // Move to trash (save original data)
        const [deletedItem] = await db.insert(deletedItems).values({
            userId,
            originalData: item,
        }).returning({ id: deletedItems.id });

        // Delete the content item (cascades will handle related tables)
        await db.delete(contentItems).where(eq(contentItems.id, id));

        // Enforce 30-item cap (FIFO)
        const allDeletedItems = await db.query.deletedItems.findMany({
            where: eq(deletedItems.userId, userId),
            orderBy: [desc(deletedItems.deletedAt)],
        });

        if (allDeletedItems.length > 30) {
            // Keep the newest 30, delete the rest
            const itemsToDelete = allDeletedItems.slice(30);
            const idsToDelete = itemsToDelete.map(i => i.id);
            if (idsToDelete.length > 0) {
                await db.delete(deletedItems).where(inArray(deletedItems.id, idsToDelete));
            }
        }

        return NextResponse.json({ success: true, deletedItemId: deletedItem.id });
    } catch (error) {
        console.error('Error deleting content:', error);
        return NextResponse.json(
            { error: 'Failed to delete content' },
            { status: 500 }
        );
    }
}
