import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { rankingSystem, Top20Filters } from '@/lib/ranking/swiss-elo';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Parse filter parameters
        const { searchParams } = new URL(req.url);
        const categoryParam = searchParams.get('categories');
        const includeSubcategories = searchParams.get('includeSubcategories') === 'true';

        const filters: Top20Filters = {};
        if (categoryParam) {
            filters.categoryIds = categoryParam.split(',').filter(Boolean);
            filters.includeSubcategories = includeSubcategories;
        }

        const top20 = await rankingSystem.getTop20(userId, filters);

        return NextResponse.json(top20);
    } catch (error) {
        console.error('Error fetching top 20:', error);
        return NextResponse.json(
            { error: 'Failed to fetch top 20' },
            { status: 500 }
        );
    }
}
