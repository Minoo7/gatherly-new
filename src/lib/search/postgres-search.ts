import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { eq, and, sql, or, desc } from 'drizzle-orm';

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
                eq(contentItems.consumed, false)
            ),
            orderBy: [desc(contentItems.createdAt)],
            limit: 50,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });
    }

    // Full-text search with ranking
    // Note: plainto_tsquery is good for simple queries.
    const results = await db.execute(sql`
    SELECT 
      ci.id,
      ci.title,
      ci.summary,
      ci.type,
      ci.url,
      ci.thumbnail_url as "thumbnailUrl",
      ci.elo_rating as "eloRating",
      ci.comparisons,
      ts_rank(
        to_tsvector('english', ci.title || ' ' || ci.summary || ' ' || COALESCE(ci.raw_content, '')),
        plainto_tsquery('english', ${query})
      ) as rank
    FROM content_items ci
    WHERE 
      ci.user_id = ${userId}
      AND ci.consumed = false
      AND to_tsvector('english', ci.title || ' ' || ci.summary || ' ' || COALESCE(ci.raw_content, ''))
          @@ plainto_tsquery('english', ${query})
      ${filters?.type ? sql`AND ci.type = ${filters.type}` : sql``}
    ORDER BY rank DESC
    LIMIT 50
  `);

    // We need to fetch tags/categories for these results manually or via a second query if needed.
    // For MVP, let's just return the basic info.
    // Or we can map IDs and fetch details.

    return results.map((row: any) => ({
        ...row,
        // Map snake_case to camelCase if needed, though Drizzle usually handles this.
        // Since we used raw SQL, we get raw column names unless aliased.
        // I aliased thumbnailUrl and eloRating above.
    }));
}

export async function fuzzySearch(userId: string, query: string) {
    // Fuzzy search using pg_trgm trigram similarity
    const results = await db.execute(sql`
    SELECT 
      ci.id,
      ci.title,
      ci.summary,
      ci.type,
      ci.url,
      ci.thumbnail_url as "thumbnailUrl",
      ci.elo_rating as "eloRating",
      ci.comparisons,
      similarity(title, ${query}) as title_similarity,
      similarity(summary, ${query}) as summary_similarity
    FROM content_items ci
    WHERE 
      user_id = ${userId}
      AND consumed = false
      AND (
        title % ${query}
        OR summary % ${query}
      )
    ORDER BY 
      GREATEST(
        similarity(title, ${query}),
        similarity(summary, ${query})
      ) DESC
    LIMIT 50
  `);

    return results;
}
