import { db } from '@/lib/db';
import { contentItems, contentItemsTags, tags, contentItemsCategories, categories, ContentItemWithRelations } from '@/lib/db/schema';
import { eq, and, or, desc, ilike, SQL, inArray } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

// ============= TYPES =============

/** Search filter options */
export interface SearchFilters {
    type?: string;
    tags?: string[];
    categories?: string[];
    dateFrom?: Date;
    dateTo?: Date;
}

// ============= FILTER HELPERS (DRY) =============

/**
 * Build tag filter using type-safe Drizzle subquery.
 * Returns a condition that checks if contentItems.id is in the set of items having matching tags.
 */
function buildTagFilter(tagSlugs: string[]): SQL {
    const matchingItemIds = db
        .select({ id: contentItemsTags.contentItemId })
        .from(contentItemsTags)
        .innerJoin(tags, eq(contentItemsTags.tagId, tags.id))
        .where(inArray(tags.slug, tagSlugs));

    return inArray(contentItems.id, matchingItemIds);
}

/**
 * Build category filter using type-safe Drizzle subquery.
 * Returns a condition that checks if contentItems.id is in the set of items having matching categories.
 */
function buildCategoryFilter(categorySlugs: string[]): SQL {
    const matchingItemIds = db
        .select({ id: contentItemsCategories.contentItemId })
        .from(contentItemsCategories)
        .innerJoin(categories, eq(contentItemsCategories.categoryId, categories.id))
        .where(inArray(categories.slug, categorySlugs));

    return inArray(contentItems.id, matchingItemIds);
}

/**
 * Build base conditions shared by all search modes.
 * Includes: userId, consumed=false, archived=false, and optional type/tag/category filters.
 */
function buildBaseConditions(userId: string, filters?: SearchFilters): SQL[] {
    const conditions: SQL[] = [
        eq(contentItems.userId, userId),
        eq(contentItems.consumed, false),
        eq(contentItems.archived, false),
    ];

    if (filters?.type) {
        conditions.push(eq(contentItems.type, filters.type));
    }

    if (filters?.tags && filters.tags.length > 0) {
        conditions.push(buildTagFilter(filters.tags));
    }

    if (filters?.categories && filters.categories.length > 0) {
        conditions.push(buildCategoryFilter(filters.categories));
    }

    return conditions;
}

/**
 * Hydrate content items with relations (tags, categories).
 * Re-applies base conditions as defense-in-depth.
 * Preserves the order of the input IDs.
 */
async function hydrateResults(
    ids: string[],
    baseConditions: SQL[]
): Promise<ContentItemWithRelations[]> {
    if (ids.length === 0) return [];

    const items = await db.query.contentItems.findMany({
        where: and(...baseConditions, inArray(contentItems.id, ids)),
        with: {
            tags: { with: { tag: true } },
            categories: { with: { category: true } },
        },
    });

    // Preserve the original ordering from search ranking
    return items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) as ContentItemWithRelations[];
}

// ============= FTS HELPERS =============

function createSearchVector() {
    return sql`to_tsvector('english', ${contentItems.title} || ' ' || ${contentItems.summary} || ' ' || COALESCE(${contentItems.rawContent}, ''))`;
}

function createSearchQuery(query: string) {
    return sql`plainto_tsquery('english', ${query})`;
}

// ============= MAIN SEARCH FUNCTIONS =============

/**
 * Full-text search with optional filters.
 * Falls back to ILIKE if FTS returns no results.
 * Returns hydrated content items with tags and categories.
 */
export async function searchContent(
    userId: string,
    query: string,
    filters?: SearchFilters
): Promise<ContentItemWithRelations[]> {
    const baseConditions = buildBaseConditions(userId, filters);

    // Handle "No Query" case - just return filtered items
    if (!query) {
        const items = await db.query.contentItems.findMany({
            where: and(...baseConditions),
            orderBy: [desc(contentItems.createdAt)],
            limit: 50,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });
        return items as ContentItemWithRelations[];
    }

    // Try full-text search first
    const ftsConditions = [
        ...baseConditions,
        sql`${createSearchVector()} @@ ${createSearchQuery(query)}`,
    ];

    const ftsResults = await db
        .select({
            id: contentItems.id,
            rank: sql<number>`ts_rank(${createSearchVector()}, ${createSearchQuery(query)})`.as('rank'),
        })
        .from(contentItems)
        .where(and(...ftsConditions))
        .orderBy(desc(sql`ts_rank(${createSearchVector()}, ${createSearchQuery(query)})`))
        .limit(50);

    let searchIds: string[] = [];

    if (ftsResults.length > 0) {
        searchIds = ftsResults.map(r => r.id);
    } else {
        // Fallback to ILIKE search
        console.log(`[SEARCH] Full-text search returned 0 results, falling back to ILIKE search`);
        const likePattern = `%${query}%`;

        const likeConditions = [
            ...baseConditions,
            or(
                ilike(contentItems.title, likePattern),
                ilike(contentItems.summary, likePattern),
                sql`${contentItems.rawContent} ILIKE ${likePattern}`
            )!,
        ];

        const likeResults = await db
            .select({ id: contentItems.id })
            .from(contentItems)
            .where(and(...likeConditions))
            .orderBy(desc(contentItems.createdAt))
            .limit(50);

        searchIds = likeResults.map(r => r.id);
    }

    return hydrateResults(searchIds, baseConditions);
}

/**
 * Fuzzy search using pg_trgm trigram similarity.
 * Supports the same filters as searchContent.
 * Returns hydrated content items with tags and categories.
 */
export async function fuzzySearch(
    userId: string,
    query: string,
    filters?: SearchFilters
): Promise<ContentItemWithRelations[]> {
    const baseConditions = buildBaseConditions(userId, filters);

    // Get matching IDs with trigram similarity
    const results = await db
        .select({ id: contentItems.id })
        .from(contentItems)
        .where(
            and(
                ...baseConditions,
                or(
                    sql`${contentItems.title} % ${query}`,
                    sql`${contentItems.summary} % ${query}`
                )
            )
        )
        .orderBy(
            desc(sql`GREATEST(similarity(${contentItems.title}, ${query}), similarity(${contentItems.summary}, ${query}))`)
        )
        .limit(50);

    const searchIds = results.map(r => r.id);
    return hydrateResults(searchIds, baseConditions);
}
