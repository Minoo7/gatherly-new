'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Archive, RotateCcw, ExternalLink, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

export default function RecentlyDeletedPage() {
    const queryClient = useQueryClient();

    const { data, isLoading } = useQuery({
        queryKey: ['recently-deleted'],
        queryFn: async () => {
            const res = await fetch('/api/ranking/recently-deleted');
            if (!res.ok) throw new Error('Failed to fetch recently deleted items');
            return res.json();
        },
    });

    const restore = useMutation({
        mutationFn: async (contentItemId: string) => {
            const res = await fetch('/api/ranking/undo-remove', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contentItemId }),
            });
            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.error || 'Failed to restore');
            }
            return res.json();
        },
        onSuccess: () => {
            toast.success('Item restored to ranking');
            queryClient.invalidateQueries({ queryKey: ['recently-deleted'] });
            queryClient.invalidateQueries({ queryKey: ['content'] });
            queryClient.invalidateQueries({ queryKey: ['top-20'] });
            queryClient.invalidateQueries({ queryKey: ['next-comparison'] });
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to restore item');
        },
    });

    if (isLoading) {
        return (
            <div className="container mx-auto py-8 max-w-4xl">
                <h1 className="text-3xl font-bold mb-6">Recently Deleted</h1>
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
                    Items removed from ranking. Only the 30 most recent are kept.
                </p>
            </div>

            {/* Info banner */}
            <Card className="p-4 mb-6 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
                <div className="flex gap-3 items-start">
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-500 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800 dark:text-amber-200">
                        <p className="font-medium mb-1">About Recently Deleted</p>
                        <p className="text-amber-700 dark:text-amber-300">
                            When you remove an item from ranking, it&apos;s moved here. Only the 30 most recently 
                            deleted items are preserved. When you remove a 31st item, the oldest one is 
                            <strong> permanently deleted</strong> and cannot be recovered.
                        </p>
                    </div>
                </div>
            </Card>

            {items.length === 0 ? (
                <Card className="p-12 text-center">
                    <Archive className="w-12 h-12 mx-auto mb-3 opacity-50 text-muted-foreground" />
                    <p className="text-muted-foreground">No recently deleted items</p>
                    <p className="text-sm text-muted-foreground mt-1">
                        Items you remove from ranking will appear here
                    </p>
                </Card>
            ) : (
                <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
                        <span>{items.length} item{items.length !== 1 ? 's' : ''}</span>
                        <span>{30 - items.length} slot{30 - items.length !== 1 ? 's' : ''} remaining</span>
                    </div>

                    {items.map((item: any) => (
                        <Card key={item.id} className="p-4">
                            <div className="flex items-start gap-4">
                                {item.thumbnailUrl && (
                                    <img
                                        src={item.thumbnailUrl}
                                        alt=""
                                        className="w-16 h-16 object-cover rounded flex-shrink-0"
                                    />
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start gap-2 mb-1">
                                        <h3 className="font-semibold text-base line-clamp-1 flex-1">
                                            {item.title}
                                        </h3>
                                        <Badge variant="secondary" className="flex-shrink-0">
                                            {item.type}
                                        </Badge>
                                    </div>
                                    <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                        {item.summary}
                                    </p>
                                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                        <span>
                                            Removed {item.archivedAt 
                                                ? formatDistanceToNow(new Date(item.archivedAt), { addSuffix: true })
                                                : 'recently'
                                            }
                                        </span>
                                        {item.categories?.length > 0 && (
                                            <span>
                                                {item.categories.map((c: any) => c.category?.name).filter(Boolean).join(', ')}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex gap-2 flex-shrink-0">
                                    {item.url && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                        >
                                            <a href={item.url} target="_blank" rel="noopener noreferrer">
                                                <ExternalLink className="w-4 h-4" />
                                            </a>
                                        </Button>
                                    )}
                                    <Button
                                        variant="default"
                                        size="sm"
                                        onClick={() => restore.mutate(item.id)}
                                        disabled={restore.isPending}
                                    >
                                        <RotateCcw className="w-4 h-4 mr-2" />
                                        Restore
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
