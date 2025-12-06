import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { deletedItems } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';

export async function GET(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const items = await db.query.deletedItems.findMany({
            where: eq(deletedItems.userId, userId),
            orderBy: [desc(deletedItems.deletedAt)],
            limit: 30, // Keep in sync with UI messaging
        });

        return NextResponse.json({ items });
    } catch (error) {
        console.error('Error fetching trash:', error);
        return NextResponse.json(
            { error: 'Failed to fetch trash' },
            { status: 500 }
        );
    }
}
