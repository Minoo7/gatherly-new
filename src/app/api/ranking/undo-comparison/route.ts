import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems, rankingComparisons } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const undoComparisonSchema = z.object({
    comparisonId: z.string().uuid(),
    winnerId: z.string().uuid(),
    loserId: z.string().uuid(),
    winnerOldRating: z.number(),
    loserOldRating: z.number(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { comparisonId, winnerId, loserId, winnerOldRating, loserOldRating } = 
            undoComparisonSchema.parse(body);

        // Verify the comparison exists and belongs to this user
        const comparison = await db.query.rankingComparisons.findFirst({
            where: and(
                eq(rankingComparisons.id, comparisonId),
                eq(rankingComparisons.userId, userId),
            ),
        });

        if (!comparison) {
            return NextResponse.json(
                { error: 'Comparison not found' },
                { status: 404 }
            );
        }

        // Verify the comparison matches the provided winner/loser IDs
        if (comparison.winnerId !== winnerId || comparison.loserId !== loserId) {
            return NextResponse.json(
                { error: 'Comparison data mismatch' },
                { status: 400 }
            );
        }

        // Get current item states to decrement comparisons
        const [winner, loser] = await Promise.all([
            db.query.contentItems.findFirst({ where: eq(contentItems.id, winnerId) }),
            db.query.contentItems.findFirst({ where: eq(contentItems.id, loserId) }),
        ]);

        if (!winner || !loser) {
            return NextResponse.json(
                { error: 'One or both items no longer exist' },
                { status: 404 }
            );
        }

        // Rollback in a transaction
        await db.transaction(async (tx) => {
            // Delete the comparison record
            await tx.delete(rankingComparisons).where(eq(rankingComparisons.id, comparisonId));

            // Restore winner's old rating and decrement comparisons
            await tx
                .update(contentItems)
                .set({
                    eloRating: winnerOldRating,
                    comparisons: Math.max(0, winner.comparisons - 1),
                })
                .where(eq(contentItems.id, winnerId));

            // Restore loser's old rating and decrement comparisons
            await tx
                .update(contentItems)
                .set({
                    eloRating: loserOldRating,
                    comparisons: Math.max(0, loser.comparisons - 1),
                })
                .where(eq(contentItems.id, loserId));
        });

        return NextResponse.json({
            success: true,
            comparisonId,
            winner: { id: winnerId, restoredRating: winnerOldRating },
            loser: { id: loserId, restoredRating: loserOldRating },
        });
    } catch (error) {
        console.error('Error undoing comparison:', error);
        return NextResponse.json(
            { error: 'Failed to undo comparison' },
            { status: 500 }
        );
    }
}
