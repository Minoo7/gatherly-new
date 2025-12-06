import { NextRequest, NextResponse } from 'next/server';
import { getUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const undoRemoveSchema = z.object({
    contentItemId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { contentItemId } = undoRemoveSchema.parse(body);

        // Verify item exists, belongs to user, and is currently archived
        const item = await db.query.contentItems.findFirst({
            where: and(
                eq(contentItems.id, contentItemId),
                eq(contentItems.userId, userId),
            ),
        });

        if (!item) {
            // Item may have been permanently deleted due to the 30-item cap
            return NextResponse.json(
                { error: 'Item not found. It may have been permanently deleted.' },
                { status: 404 }
            );
        }

        if (!item.archived) {
            return NextResponse.json(
                { error: 'Item is not archived' },
                { status: 400 }
            );
        }

        // Restore the item
        await db
            .update(contentItems)
            .set({
                archived: false,
                archivedAt: null,
            })
            .where(eq(contentItems.id, contentItemId));

        return NextResponse.json({
            success: true,
            contentItemId,
        });
    } catch (error) {
        console.error('Error undoing removal:', error);
        return NextResponse.json(
            { error: 'Failed to undo removal' },
            { status: 500 }
        );
    }
}
