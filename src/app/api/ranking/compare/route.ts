import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { rankingSystem } from '@/lib/ranking/swiss-elo';
import { z } from 'zod';

const compareSchema = z.object({
    winnerId: z.string(),
    loserId: z.string(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { winnerId, loserId } = compareSchema.parse(body);

        // Determine context (simple logic for now, could be passed from client)
        // For now, we assume if it was served, it's valid.
        // Ideally, we should pass the context from the client or infer it.
        // Let's assume 'swiss-tournament' as default if not specified, 
        // but the system logic handles context internally mostly for round tracking.
        // We can pass a generic context or try to infer.
        // The `recordComparison` method takes a context string.

        // Let's just use 'manual' or 'app' for now if we don't track it on client.
        // Or better, update the schema to accept context.

        const result = await rankingSystem.recordComparison(
            userId,
            winnerId,
            loserId,
            'app-ranking' // Generic context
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
