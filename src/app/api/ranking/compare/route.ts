import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { rankingSystem } from '@/lib/ranking/swiss-elo';
import { z } from 'zod';

const compareSchema = z.object({
    winnerId: z.string(),
    loserId: z.string(),
    context: z.string().optional(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { winnerId, loserId, context } = compareSchema.parse(body);

        const result = await rankingSystem.recordComparison(
            userId,
            winnerId,
            loserId,
            context || 'app-ranking'
        );

        return NextResponse.json({ success: true, result });
    } catch (error) {
        console.error('Error recording comparison:', error);
        return NextResponse.json(
            { error: 'Failed to record comparison' },
            { status: 500 }
        );
    }
}
