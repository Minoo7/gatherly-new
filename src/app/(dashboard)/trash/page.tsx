'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2, RotateCcw, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function TrashPage() {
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
                <h1 className="text-3xl font-bold mb-2">Trash</h1>
                <p className="text-muted-foreground">
                    Items will be permanently deleted after 30 days
                </p>
            </div>

            {items.length === 0 ? (
                <Card className="p-12 text-center">
                    <Trash2 className="w-12 h-12 mx-auto mb-3 opacity-50 text-muted-foreground" />
                    <p className="text-muted-foreground">Trash is empty</p>
                </Card>
            ) : (
                <div className="space-y-3">
                    {items.map((item: any) => (
                        <Card key={item.id} className="p-4">
                            <div className="flex items-start gap-4">
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-base mb-1 line-clamp-1">
                                        {item.originalData.title}
                                    </h3>
                                    <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                        {item.originalData.summary}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Deleted {new Date(item.deletedAt).toLocaleDateString()}
                                    </p>
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => restore.mutate(item.id)}
                                        disabled={restore.isPending}
                                    >
                                        <RotateCcw className="w-4 h-4 mr-2" />
                                        Restore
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
                                    >
                                        <Trash2 className="w-4 h-4" />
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
