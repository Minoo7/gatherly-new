'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { toast } from 'sonner';
import { ContentCard } from './ContentCard';
import { ProcessingProgress } from './ProcessingProgress';
import { EditContentDialog } from './EditContentDialog';

interface ContentItem {
    id: string;
    title: string;
    summary: string;
    type: string;
    url?: string | null;
    thumbnailUrl?: string | null;
    consumed: boolean;
    createdAt: string;
    tags?: { tag: { name: string } }[];
    categories?: { category: { name: string } }[];
}

export function ContentList() {
    const queryClient = useQueryClient();
    const [editItem, setEditItem] = useState<ContentItem | null>(null);
    const { data, isLoading, error } = useQuery({
        queryKey: ['content'],
        queryFn: async () => {
            const res = await fetch('/api/content');
            if (!res.ok) throw new Error('Failed to fetch content');
            return res.json();
        },
        // Refetch more frequently when there are processing items
        refetchInterval: (query) => {
            const processingCount = query.state.data?.processingCount || 0;
            return processingCount > 0 ? 2000 : false; // Poll every 2s when processing
        },
    });

    const markConsumed = async (id: string) => {
        try {
            const res = await fetch(`/api/content/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ consumed: true }),
            });

            if (!res.ok) throw new Error('Failed to mark as consumed');

            toast.success('Marked as consumed');
            queryClient.invalidateQueries({ queryKey: ['content'] });
        } catch (error) {
            toast.error('Failed to update');
        }
    };

    const undoMoveToTrash = async (deletedItemId: string) => {
        try {
            const res = await fetch(`/api/trash/${deletedItemId}/restore`, {
                method: 'POST',
            });

            if (!res.ok) throw new Error('Failed to restore');

            toast.success('Restored from trash');
            queryClient.invalidateQueries({ queryKey: ['content'] });
            queryClient.invalidateQueries({ queryKey: ['trash'] });
        } catch (error) {
            toast.error('Failed to restore item');
        }
    };

    const moveToTrash = async (id: string) => {
        try {
            const res = await fetch(`/api/content/${id}`, {
                method: 'DELETE',
            });

            if (!res.ok) throw new Error('Failed to delete');

            const data = await res.json();

            toast.success('Moved to trash', {
                action: data.deletedItemId ? {
                    label: 'Undo',
                    onClick: () => undoMoveToTrash(data.deletedItemId),
                } : undefined,
            });
            queryClient.invalidateQueries({ queryKey: ['content'] });
            queryClient.invalidateQueries({ queryKey: ['trash'] });
        } catch (error) {
            toast.error('Failed to delete');
        }
    };

    if (isLoading) {
        return (
            <div className="grid gap-4">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="border rounded-lg p-4 animate-pulse">
                        <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                        <div className="h-3 bg-muted rounded w-full mb-2" />
                        <div className="h-3 bg-muted rounded w-2/3" />
                    </div>
                ))}
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-8 text-muted-foreground">
                <p>Failed to load content</p>
            </div>
        );
    }

    const items = data?.items || [];

    return (
        <div className="space-y-4">
            {/* Show processing progress */}
            <ProcessingProgress />

            {items.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border rounded-lg border-dashed">
                    <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p className="text-lg font-medium">No content yet</p>
                    <p className="text-sm mt-1">Add your first item using the form above</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {items.map((item: ContentItem) => (
                        <ContentCard
                            key={item.id}
                            item={item}
                            onMarkConsumed={markConsumed}
                            onDelete={moveToTrash}
                            onEdit={(cardItem) => setEditItem({
                                id: cardItem.id,
                                title: cardItem.title,
                                summary: cardItem.summary,
                                type: cardItem.type,
                                url: cardItem.url,
                                thumbnailUrl: cardItem.thumbnailUrl,
                                consumed: cardItem.consumed ?? false,
                                createdAt: typeof cardItem.createdAt === 'string'
                                    ? cardItem.createdAt
                                    : cardItem.createdAt?.toISOString() ?? new Date().toISOString(),
                                tags: cardItem.tags,
                                categories: cardItem.categories,
                            })}
                        />
                    ))}
                </div>
            )}

            {/* Edit Dialog */}
            <EditContentDialog
                item={editItem}
                open={!!editItem}
                onOpenChange={(open) => !open && setEditItem(null)}
            />
        </div>
    );
}
