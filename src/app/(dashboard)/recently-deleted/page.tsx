'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2, RotateCcw, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ContentCard } from '@/components/ContentCard';

export default function RecentlyDeletedPage() {
    const queryClient = useQueryClient();

    const { data, isLoading } = useQuery({
        queryKey: ['trash'],
        queryFn: async () => {
            const res = await fetch('/api/trash');
            if (!res.ok) throw new Error('Failed to fetch trash');
            return res.json();
        },
    });

    const restore = useMutation({
        mutationFn: async (id: string) => {
            const res = await fetch(`/api/trash/${id}/restore`, { method: 'POST' });
            if (!res.ok) throw new Error('Failed to restore');
            return res.json();
        },
        onSuccess: () => {
            toast.success('Item restored');
            queryClient.invalidateQueries({ queryKey: ['trash'] });
            queryClient.invalidateQueries({ queryKey: ['content'] });
        },
    });

    const permanentDelete = useMutation({
        mutationFn: async (id: string) => {
            const res = await fetch(`/api/trash/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Failed to delete permanently');
            return res.json();
        },
        onSuccess: () => {
            toast.success('Item permanently deleted');
            queryClient.invalidateQueries({ queryKey: ['trash'] });
        },
    });

    if (isLoading) {
        return (
            <div className="container mx-auto py-8 max-w-4xl">
                <h1 className="text-3xl font-bold mb-6">Trash</h1>
                <div className="flex justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
            </div>
        );
    }

    const items = data?.items || [];

    return (
        <div className="container mx-auto py-8 max-w-4xl">
            <div className="mb-6">
                <h1 className="text-3xl font-bold mb-2">Recently Deleted</h1>
                <p className="text-muted-foreground">
                    Items deleted from ranking or dashboard. Only the 30 most recent are kept.
                </p>
            </div>

            {items.length === 0 ? (
                <Card className="p-12 text-center">
                    <Trash2 className="w-12 h-12 mx-auto mb-3 opacity-50 text-muted-foreground" />
                    <p className="text-muted-foreground">No recently deleted items</p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {items.map((item: any) => (
                        <ContentCard
                            key={item.id}
                            item={{
                                ...item.originalData,
                                id: item.id, // Use the trash item ID for keys/actions where appropriate, but display original data
                                createdAt: item.deletedAt, // Show deletion date as the "created/added" date context in the card or handle via custom rendering if needed. 
                                // Actually ContentCard shows createdAt as "Added {date}". For trash, "Deleted {date}" would be better.
                                // But ContentCard structure is rigid. Let's see. 
                                // We can use the 'actions' slot for buttons.
                                // The card content (title, summary, type, img) comes from originalData.
                            }}
                            // We construct a specific item object for display
                            // item.originalData has { id, title, summary, type, ... }
                            // We want to pass that to ContentCard. 

                            // But wait, the ID in ContentCard actions (onDelete) returns the item ID.
                            // Here 'restore' and 'permanentDelete' need the TRASH item ID (item.id), not item.originalData.id.

                            // Let's pass item.originalData mixed with item.id to ensure the card displays correctly
                            // but we handle actions manually via the 'actions' prop to control the IDs.

                            // Actually, let's just use the 'actions' prop for the buttons and pass the display data.

                            showCategories={true}
                            showTags={true}
                            showElo={false}
                            showComparisons={false}
                            showCreatedAt={false} // We will manually show "Deleted at" if we want, or rely on the item.createdAt hack.
                            // Let's hide standard createdAt and maybe show deletedAt in the summary or invalid fields? 
                            // ContentCard doesn't have a "subtitle" slot other than summary.

                            actions={
                                <div className="flex flex-col gap-1 flex-shrink-0">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => restore.mutate(item.id)}
                                        disabled={restore.isPending}
                                        title="Restore"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                    </Button>
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => {
                                            if (confirm('Permanently delete this item?')) {
                                                permanentDelete.mutate(item.id);
                                            }
                                        }}
                                        disabled={permanentDelete.isPending}
                                        title="Delete Permanently"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                    <div className="text-xs text-muted-foreground text-center mt-1">
                                        {new Date(item.deletedAt).toLocaleDateString()}
                                    </div>
                                </div>
                            }
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
