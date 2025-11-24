import { db } from '@/lib/db';
import { contentItems, contentRelationships } from '@/lib/db/schema';
import { sql, eq, and, not } from 'drizzle-orm';

export async function findSimilarItems(userId: string, embedding: number[], limit: number = 5) {
    // Use pgvector cosine similarity
    const results = await db.execute(sql`
    SELECT 
      id,
      title,
      1 - (embedding <=> ${JSON.stringify(embedding)}::vector) as similarity
    FROM content_items
    WHERE user_id = ${userId}
      AND embedding IS NOT NULL
    ORDER BY embedding <=> ${JSON.stringify(embedding)}::vector
    LIMIT ${limit}
  `);

    return results.map((row: any) => ({
        id: row.id,
        title: row.title,
        similarity: parseFloat(row.similarity),
    }));
}

export async function linkRelatedItems(itemId: string, similarItems: { id: string; similarity: number }[]) {
    // Create relationships for highly similar items
    for (const item of similarItems) {
        if (item.id === itemId) continue;
        if (item.similarity < 0.7) continue; // Only link if similarity is high enough

        // Check if relationship already exists
        const existing = await db.query.contentRelationships.findFirst({
            where: sql`
        (item_a_id = ${itemId} AND item_b_id = ${item.id})
        OR (item_a_id = ${item.id} AND item_b_id = ${itemId})
      `,
        });

        if (!existing) {
            await db.insert(contentRelationships).values({
                itemAId: itemId,
                itemBId: item.id,
                relationshipType: 'similar',
                similarityScore: item.similarity,
            });
        }
    }
}
