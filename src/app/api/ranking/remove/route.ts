import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { z } from 'zod';

const removeSchema = z.object({
    contentItemId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { contentItemId } = removeSchema.parse(body);

        // Verify item exists and belongs to user
        const item = await db.query.contentItems.findFirst({
            where: and(
                eq(contentItems.id, contentItemId),
                eq(contentItems.userId, userId),
            ),
        });

        if (!item) {
            return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        }

        if (item.archived) {
            return NextResponse.json({ error: 'Item is already archived' }, { status: 400 });
        }

        // Archive the item
        await db
            .update(contentItems)
            .set({
                archived: true,
                archivedAt: new Date(),
            })
            .where(eq(contentItems.id, contentItemId));

        // Enforce the 30-item cap: find and permanently delete any items beyond 30
        const extraArchived = await db.query.contentItems.findMany({
            where: and(
                eq(contentItems.userId, userId),
                eq(contentItems.archived, true),
            ),
            orderBy: [desc(contentItems.archivedAt)],
            offset: 30,
        });

        if (extraArchived.length > 0) {
            const idsToDelete = extraArchived.map(i => i.id);
            await db.delete(contentItems).where(inArray(contentItems.id, idsToDelete));
        }

        return NextResponse.json({
            success: true,
            contentItemId,
            permanentlyDeleted: extraArchived.length,
        });
    } catch (error) {
        console.error('Error removing item from ranking:', error);
        return NextResponse.json(
            { error: 'Failed to remove item' },
            { status: 500 }
        );
    }
}
