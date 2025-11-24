import Elo from 'elo-rank';
import { db } from '@/lib/db';
import { contentItems, rankingComparisons } from '@/lib/db/schema';
import { eq, and, lt, desc, asc, sql, inArray } from 'drizzle-orm';

const elo = new Elo(32); // K-factor for ELO rating

export class SwissEloRankingSystem {
    /**
     * Swiss Tournament: Each item plays ~log2(n) rounds
     * Each round, items are paired by similar ratings
     * This gives 80-90% accurate ranking with minimal comparisons
     */

    async getNextComparison(userId: string): Promise<ComparisonTask | null> {
        // Priority 1: Refine top 20 (high priority)
        const topRefinement = await this.refineTop20(userId);
        if (topRefinement) return topRefinement;

        // Priority 2: Continue Swiss tournament for rough ranking
        const tournamentPair = await this.getNextTournamentPair(userId);
        if (tournamentPair) return tournamentPair;

        // All items well-ranked
        return null;
    }

    /**
     * Refine top 20: Make sure top items have high-confidence rankings
     */
    private async refineTop20(userId: string): Promise<ComparisonTask | null> {
        // Get current top 20 unconsumed items
        const topItems = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                eq(contentItems.consumed, false)
            ),
            orderBy: [desc(contentItems.eloRating), desc(contentItems.comparisons)],
            limit: 20,
        });

        if (topItems.length < 2) return null;

        // Find pairs in top 20 that haven't been compared yet
        for (let i = 0; i < topItems.length - 1; i++) {
            // Prioritize items with fewer comparisons
            if (topItems[i].comparisons >= 10) continue;

            for (let j = i + 1; j < topItems.length; j++) {
                const alreadyCompared = await this.haveBeenCompared(
                    topItems[i].id,
                    topItems[j].id
                );

                if (!alreadyCompared) {
                    return {
                        itemA: topItems[i],
                        itemB: topItems[j],
                        context: 'top-20-refinement',
                        priority: 'HIGH',
                        reason: 'Refining your top priorities',
                    };
                }
            }
        }

        return null;
    }

    /**
     * Swiss tournament pairing: Pair items with similar ratings
     */
    private async getNextTournamentPair(userId: string): Promise<ComparisonTask | null> {
        // Get all items that need more comparisons
        const items = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                eq(contentItems.consumed, false),
                lt(contentItems.comparisons, 7) // Need at least 7 comparisons for Swiss
            ),
            orderBy: [asc(contentItems.comparisons), desc(contentItems.createdAt)],
        });

        if (items.length < 2) return null;

        const currentRound = Math.min(...items.map(i => i.tournamentRound || 0)) + 1;
        const totalRounds = Math.ceil(Math.log2(items.length));

        // Sort by ELO rating
        const sorted = [...items].sort((a, b) => b.eloRating - a.eloRating);

        // Find best pair: similar ratings, not yet compared
        for (let i = 0; i < sorted.length - 1; i++) {
            for (let j = i + 1; j < sorted.length; j++) {
                const ratingDiff = Math.abs(sorted[i].eloRating - sorted[j].eloRating);

                // Prefer closer ratings (within 200 points)
                if (ratingDiff > 200) continue;

                const alreadyCompared = await this.haveBeenCompared(sorted[i].id, sorted[j].id);

                if (!alreadyCompared) {
                    return {
                        itemA: sorted[i],
                        itemB: sorted[j],
                        context: 'swiss-tournament',
                        priority: 'MEDIUM',
                        reason: `Building rough ranking (Round ${currentRound}/${totalRounds})`,
                        progress: (currentRound - 1) / totalRounds,
                    };
                }
            }
        }

        // Fallback: just compare first two items that need comparisons
        if (sorted.length >= 2) {
            return {
                itemA: sorted[0],
                itemB: sorted[1],
                context: 'swiss-tournament',
                priority: 'MEDIUM',
                reason: 'Building rough ranking',
            };
        }

        return null;
    }

    /**
     * Record a comparison result and update ELO ratings
     */
    async recordComparison(
        userId: string,
        winnerId: string,
        loserId: string,
        context: string
    ) {
        const [winner, loser] = await Promise.all([
            db.query.contentItems.findFirst({ where: eq(contentItems.id, winnerId) }),
            db.query.contentItems.findFirst({ where: eq(contentItems.id, loserId) }),
        ]);

        if (!winner || !loser) throw new Error('Items not found');

        // Calculate new ELO ratings
        const expectedWinner = elo.getExpected(winner.eloRating, loser.eloRating);
        const expectedLoser = elo.getExpected(loser.eloRating, winner.eloRating);

        const newWinnerRating = elo.updateRating(expectedWinner, 1, winner.eloRating);
        const newLoserRating = elo.updateRating(expectedLoser, 0, loser.eloRating);

        // Determine if context is top-20 refinement
        const isTop20 = context === 'top-20-refinement';
        const roundNumber = isTop20 ? null : (winner.tournamentRound || 0) + 1;

        // Update database in transaction
        await db.transaction(async (tx) => {
            // Record comparison
            await tx.insert(rankingComparisons).values({
                userId,
                winnerId,
                loserId,
                roundNumber,
                context,
            });

            // Update winner
            await tx
                .update(contentItems)
                .set({
                    eloRating: newWinnerRating,
                    comparisons: winner.comparisons + 1,
                    tournamentRound: roundNumber !== null ? roundNumber : winner.tournamentRound,
                    lastCompared: new Date(),
                })
                .where(eq(contentItems.id, winnerId));

            // Update loser
            await tx
                .update(contentItems)
                .set({
                    eloRating: newLoserRating,
                    comparisons: loser.comparisons + 1,
                    tournamentRound: roundNumber !== null ? roundNumber : loser.tournamentRound,
                    lastCompared: new Date(),
                })
                .where(eq(contentItems.id, loserId));
        });

        return {
            winner: { id: winnerId, oldRating: winner.eloRating, newRating: newWinnerRating },
            loser: { id: loserId, oldRating: loser.eloRating, newRating: newLoserRating },
        };
    }

    /**
     * Get the top 20 working set
     */
    async getTop20(userId: string) {
        const topItems = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                eq(contentItems.consumed, false)
            ),
            orderBy: [desc(contentItems.eloRating), desc(contentItems.comparisons)],
            limit: 20,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        const needsRefinement = topItems.filter(item => item.comparisons < 10).length > 0;

        const totalUnconsumed = await db
            .select({ count: sql<number>`count(*)` })
            .from(contentItems)
            .where(and(
                eq(contentItems.userId, userId),
                eq(contentItems.consumed, false)
            ));

        return {
            items: topItems,
            needsRefinement,
            totalUnconsumed: Number(totalUnconsumed[0].count),
        };
    }

    /**
     * Mark item as consumed
     */
    async markConsumed(itemId: string, userId: string) {
        await db
            .update(contentItems)
            .set({
                consumed: true,
                consumedAt: new Date(),
                inTopTier: false,
            })
            .where(and(
                eq(contentItems.id, itemId),
                eq(contentItems.userId, userId)
            ));

        // Check if we need to refine the new top 20
        const top20 = await this.getTop20(userId);

        return {
            success: true,
            needsRefinement: top20.needsRefinement,
        };
    }

    /**
     * Check if two items have been compared
     */
    private async haveBeenCompared(itemAId: string, itemBId: string): Promise<boolean> {
        const comparison = await db.query.rankingComparisons.findFirst({
            where: sql`
        (winner_id = ${itemAId} AND loser_id = ${itemBId})
        OR (winner_id = ${itemBId} AND loser_id = ${itemAId})
      `,
        });

        return !!comparison;
    }
}

interface ComparisonTask {
    itemA: any;
    itemB: any;
    context: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    reason: string;
    progress?: number;
}

export const rankingSystem = new SwissEloRankingSystem();
