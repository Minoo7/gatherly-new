import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { rankingSystem } from '@/lib/ranking/swiss-elo';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const top20 = await rankingSystem.getTop20(userId);

        return NextResponse.json(top20);
    } catch (error) {
        console.error('Error fetching top 20:', error);
        return NextResponse.json(
            { error: 'Failed to fetch top 20' },
            { status: 500 }
        );
    }
}
