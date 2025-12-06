import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { searchContent, fuzzySearch } from '@/lib/search/postgres-search';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const query = searchParams.get('q');
        const type = searchParams.get('type') || undefined;
        const mode = searchParams.get('mode') || 'fulltext'; // 'fulltext' or 'fuzzy'

        console.log(`[SEARCH] userId: ${userId}, query: "${query}", mode: ${mode}, type: ${type}`);

        if (!query) {
            return NextResponse.json([]);
        }

        let results;
        if (mode === 'fuzzy') {
            results = await fuzzySearch(userId, query);
        } else {
            results = await searchContent(userId, query, { type });
        }

        console.log(`[SEARCH] Found ${results.length} results`);

        return NextResponse.json(results);
    } catch (error) {
        console.error('Error searching content:', error);
        return NextResponse.json(
            { error: 'Failed to search content', details: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
