import { db } from '@/lib/db';
import { contentItems, contentRelationships } from '@/lib/db/schema';
import { sql, eq, and, or, isNotNull, desc } from 'drizzle-orm';

export async function findSimilarItems(userId: string, embedding: number[], limit: number = 5) {
    // Use pgvector cosine similarity
    // Note: The <=> operator is pgvector's cosine distance operator
    const embeddingVector = `[${embedding.join(',')}]`;

    const results = await db
        .select({
            id: contentItems.id,
            title: contentItems.title,
            similarity: sql<number>`1 - (${contentItems.embedding} <=> ${embeddingVector}::vector)`.as('similarity'),
        })
        .from(contentItems)
        .where(
            and(
                eq(contentItems.userId, userId),
                isNotNull(contentItems.embedding)
            )
        )
        .orderBy(sql`${contentItems.embedding} <=> ${embeddingVector}::vector`)
        .limit(limit);

    return results.map(row => ({
        id: row.id,
        title: row.title,
        similarity: Number(row.similarity),
    }));
}

export async function linkRelatedItems(itemId: string, similarItems: { id: string; similarity: number }[]) {
    // Create relationships for highly similar items
    for (const item of similarItems) {
        if (item.id === itemId) continue;
        if (item.similarity < 0.7) continue; // Only link if similarity is high enough

        // Check if relationship already exists using Drizzle or()
        const existing = await db.query.contentRelationships.findFirst({
            where: or(
                and(
                    eq(contentRelationships.itemAId, itemId),
                    eq(contentRelationships.itemBId, item.id)
                ),
                and(
                    eq(contentRelationships.itemAId, item.id),
                    eq(contentRelationships.itemBId, itemId)
                )
            ),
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
