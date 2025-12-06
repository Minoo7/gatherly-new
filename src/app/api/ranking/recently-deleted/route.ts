import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get the 30 most recently archived items for this user
        const items = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                eq(contentItems.archived, true),
            ),
            orderBy: [desc(contentItems.archivedAt)],
            limit: 30,
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        return NextResponse.json({ items });
    } catch (error) {
        console.error('Error fetching recently deleted items:', error);
        return NextResponse.json(
            { error: 'Failed to fetch recently deleted items' },
            { status: 500 }
        );
    }
}
