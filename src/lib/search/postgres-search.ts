import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { eq, and, or, desc, ilike, SQL } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

// PostgreSQL full-text search helper - creates tsvector from content fields
function createSearchVector() {
    return sql`to_tsvector('english', ${contentItems.title} || ' ' || ${contentItems.summary} || ' ' || COALESCE(${contentItems.rawContent}, ''))`;
}

// PostgreSQL full-text search helper - creates tsquery from user input
function createSearchQuery(query: string) {
    return sql`plainto_tsquery('english', ${query})`;
}

export async function searchContent(
    userId: string,
    query: string,
    filters?: {
        type?: string;
        tags?: string[];
        categories?: string[];
        dateFrom?: Date;
        dateTo?: Date;
    }
) {
    if (!query) {
        // No query - just filter and return
        return await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                filters?.type ? eq(contentItems.type, filters.type) : undefined,
                eq(contentItems.consumed, false),
                eq(contentItems.archived, false)
            ),
            orderBy: [desc(contentItems.createdAt)],
            limit: 50,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });
    }

    // Build conditions
    const conditions: SQL[] = [
        eq(contentItems.userId, userId),
        eq(contentItems.consumed, false),
        eq(contentItems.archived, false),
        sql`${createSearchVector()} @@ ${createSearchQuery(query)}`,
    ];

    if (filters?.type) {
        conditions.push(eq(contentItems.type, filters.type));
    }

    // Try full-text search using Drizzle with sql expressions
    const ftsResults = await db
        .select({
            id: contentItems.id,
            title: contentItems.title,
            summary: contentItems.summary,
            type: contentItems.type,
            url: contentItems.url,
            thumbnailUrl: contentItems.thumbnailUrl,
            eloRating: contentItems.eloRating,
            comparisons: contentItems.comparisons,
            rank: sql<number>`ts_rank(${createSearchVector()}, ${createSearchQuery(query)})`.as('rank'),
        })
        .from(contentItems)
        .where(and(...conditions))
        .orderBy(desc(sql`ts_rank(${createSearchVector()}, ${createSearchQuery(query)})`))
        .limit(50);

    // If full-text search found results, return them
    if (ftsResults.length > 0) {
        return ftsResults;
    }

    // Fallback to ILIKE search for stop words and short queries
    console.log(`[SEARCH] Full-text search returned 0 results, falling back to ILIKE search`);
    const likePattern = `%${query}%`;

    const likeConditions: SQL[] = [
        eq(contentItems.userId, userId),
        eq(contentItems.consumed, false),
        eq(contentItems.archived, false),
        or(
            ilike(contentItems.title, likePattern),
            ilike(contentItems.summary, likePattern),
            sql`${contentItems.rawContent} ILIKE ${likePattern}`
        )!,
    ];

    if (filters?.type) {
        likeConditions.push(eq(contentItems.type, filters.type));
    }

    const likeResults = await db
        .select({
            id: contentItems.id,
            title: contentItems.title,
            summary: contentItems.summary,
            type: contentItems.type,
            url: contentItems.url,
            thumbnailUrl: contentItems.thumbnailUrl,
            eloRating: contentItems.eloRating,
            comparisons: contentItems.comparisons,
        })
        .from(contentItems)
        .where(and(...likeConditions))
        .orderBy(desc(contentItems.createdAt))
        .limit(50);

    return likeResults;
}

export async function fuzzySearch(userId: string, query: string) {
    // Fuzzy search using pg_trgm trigram similarity
    // Note: This requires pg_trgm extension and uses PostgreSQL-specific operators
    const results = await db
        .select({
            id: contentItems.id,
            title: contentItems.title,
            summary: contentItems.summary,
            type: contentItems.type,
            url: contentItems.url,
            thumbnailUrl: contentItems.thumbnailUrl,
            eloRating: contentItems.eloRating,
            comparisons: contentItems.comparisons,
            titleSimilarity: sql<number>`similarity(${contentItems.title}, ${query})`.as('title_similarity'),
            summarySimilarity: sql<number>`similarity(${contentItems.summary}, ${query})`.as('summary_similarity'),
        })
        .from(contentItems)
        .where(
            and(
                eq(contentItems.userId, userId),
                eq(contentItems.consumed, false),
                eq(contentItems.archived, false),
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

    return results;
}
