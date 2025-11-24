import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { rankingSystem } from '@/lib/ranking/swiss-elo';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const task = await rankingSystem.getNextComparison(userId);

        return NextResponse.json(task || {});
    } catch (error) {
        console.error('Error fetching next comparison:', error);
        return NextResponse.json(
            { error: 'Failed to fetch comparison' },
            { status: 500 }
        );
    }
}
