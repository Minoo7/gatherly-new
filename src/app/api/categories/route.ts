import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { categories, contentItemsCategories, contentItems } from '@/lib/db/schema';
import { eq, and, countDistinct } from 'drizzle-orm';

export interface CategoryWithChildren {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
    path: string[];
    itemCount: number;
    children: CategoryWithChildren[];
}

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get all categories with item counts using Drizzle query builder
        const categoriesWithCounts = await db
            .select({
                id: categories.id,
                name: categories.name,
                slug: categories.slug,
                description: categories.description,
                parentId: categories.parentId,
                path: categories.path,
                itemCount: countDistinct(contentItems.id),
            })
            .from(categories)
            .leftJoin(
                contentItemsCategories,
                eq(categories.id, contentItemsCategories.categoryId)
            )
            .leftJoin(
                contentItems,
                and(
                    eq(contentItemsCategories.contentItemId, contentItems.id),
                    eq(contentItems.userId, userId),
                    eq(contentItems.consumed, false)
                )
            )
            .groupBy(
                categories.id,
                categories.name,
                categories.slug,
                categories.description,
                categories.parentId,
                categories.path
            );

        // Filter to only categories with items
        const categoriesWithItems = categoriesWithCounts.filter(
            cat => Number(cat.itemCount) > 0
        );

        // Build the tree structure
        const categoriesMap = new Map<string, CategoryWithChildren>();
        const rootCategories: CategoryWithChildren[] = [];

        // First pass: create all category objects
        for (const cat of categoriesWithItems) {
            categoriesMap.set(cat.id, {
                id: cat.id,
                name: cat.name,
                slug: cat.slug,
                description: cat.description,
                parentId: cat.parentId,
                path: cat.path || [],
                itemCount: Number(cat.itemCount),
                children: [],
            });
        }

        // Second pass: build tree structure
        for (const cat of categoriesMap.values()) {
            if (cat.parentId && categoriesMap.has(cat.parentId)) {
                categoriesMap.get(cat.parentId)!.children.push(cat);
            } else if (!cat.parentId) {
                rootCategories.push(cat);
            } else {
                // Parent not in results (no items), treat as root
                rootCategories.push(cat);
            }
        }

        // Sort children alphabetically
        const sortChildren = (cats: CategoryWithChildren[]) => {
            cats.sort((a, b) => a.name.localeCompare(b.name));
            for (const cat of cats) {
                sortChildren(cat.children);
            }
        };
        sortChildren(rootCategories);

        return NextResponse.json({
            categories: rootCategories,
            flat: Array.from(categoriesMap.values()),
        });
    } catch (error) {
        console.error('Error fetching categories:', error);
        return NextResponse.json(
            { error: 'Failed to fetch categories' },
            { status: 500 }
        );
    }
}
