import { db } from '@/lib/db';
import { contentItems, contentRelationships } from '@/lib/db/schema';
import { sql, eq, and, isNotNull } from 'drizzle-orm';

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
    // Uses onConflictDoNothing with the unique constraint on (itemAId, itemBId)
    // to avoid duplicate check queries - much more efficient
    for (const item of similarItems) {
        if (item.id === itemId) continue;
        if (item.similarity < 0.7) continue; // Only link if similarity is high enough

        // Insert with conflict handling - skips if relationship already exists
        // Note: This only catches exact (itemAId, itemBId) matches due to the unique constraint
        // For bidirectional uniqueness, we normalize the pair order (smaller ID first)
        const [idA, idB] = itemId < item.id ? [itemId, item.id] : [item.id, itemId];
        
        await db.insert(contentRelationships)
            .values({
                itemAId: idA,
                itemBId: idB,
                relationshipType: 'similar',
                similarityScore: item.similarity,
            })
            .onConflictDoNothing();
    }
}
