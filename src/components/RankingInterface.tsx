'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, TrendingUp, Zap, Undo2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { ContentCard, ContentItemData } from './ContentCard';
import { toast } from 'sonner';

// Types for undo stack
type UndoAction =
    | {
        type: 'comparison';
        comparisonId: string;
        winnerId: string;
        loserId: string;
        winnerOldRating: number;
        loserOldRating: number;
    }
    | {
        type: 'remove';
        contentItemId: string;
        itemTitle: string;
    };

const MAX_UNDO_STACK = 10;

export function RankingInterface() {
    const queryClient = useQueryClient();
    const [undoStack, setUndoStack] = useState<UndoAction[]>([]);

    const pushUndo = useCallback((action: UndoAction) => {
        setUndoStack(prev => {
            const newStack = [action, ...prev];
            return newStack.slice(0, MAX_UNDO_STACK);
        });
    }, []);

    const popUndo = useCallback(() => {
        setUndoStack(prev => prev.slice(1));
    }, []);

    const { data: task, isLoading } = useQuery({
        queryKey: ['next-comparison'],
        queryFn: async () => {
            const res = await fetch('/api/ranking/next');
            if (!res.ok) throw new Error('Failed to fetch comparison');
            return res.json();
        },
    });

    const recordComparison = useMutation({
        mutationFn: async ({ winnerId, loserId, context }: { winnerId: string; loserId: string; context?: string }) => {
            const res = await fetch('/api/ranking/compare', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ winnerId, loserId, context }),
            });
            if (!res.ok) throw new Error('Failed to record comparison');
            return res.json();
        },
        onSuccess: (data) => {
            // Push to undo stack
            if (data.result) {
                pushUndo({
                    type: 'comparison',
                    comparisonId: data.result.comparisonId,
                    winnerId: data.result.winner.id,
                    loserId: data.result.loser.id,
                    winnerOldRating: data.result.winner.oldRating,
                    loserOldRating: data.result.loser.oldRating,
                });
            }
            queryClient.invalidateQueries({ queryKey: ['next-comparison'] });
            queryClient.invalidateQueries({ queryKey: ['top-20'] });
        },
    });

    const removeItem = useMutation({
        mutationFn: async ({ contentItemId, itemTitle }: { contentItemId: string; itemTitle: string }) => {
            const res = await fetch('/api/ranking/remove', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contentItemId }),
            });
            if (!res.ok) throw new Error('Failed to remove item');
            return { ...(await res.json()), itemTitle };
        },
        onSuccess: (data) => {
            pushUndo({
                type: 'remove',
                contentItemId: data.contentItemId,
                itemTitle: data.itemTitle,
            });
            toast.success('Item removed from ranking');
            queryClient.invalidateQueries({ queryKey: ['next-comparison'] });
            queryClient.invalidateQueries({ queryKey: ['top-20'] });
            queryClient.invalidateQueries({ queryKey: ['recently-deleted'] });
        },
        onError: () => {
            toast.error('Failed to remove item');
        },
    });

    const undoComparison = useMutation({
        mutationFn: async (action: Extract<UndoAction, { type: 'comparison' }>) => {
            const res = await fetch('/api/ranking/undo-comparison', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    comparisonId: action.comparisonId,
                    winnerId: action.winnerId,
                    loserId: action.loserId,
                    winnerOldRating: action.winnerOldRating,
                    loserOldRating: action.loserOldRating,
                }),
            });
            if (!res.ok) throw new Error('Failed to undo comparison');
            return res.json();
        },
        onSuccess: () => {
            popUndo();
            toast.success('Comparison undone');
            queryClient.invalidateQueries({ queryKey: ['next-comparison'] });
            queryClient.invalidateQueries({ queryKey: ['top-20'] });
        },
        onError: () => {
            toast.error('Failed to undo comparison');
        },
    });

    const undoRemove = useMutation({
        mutationFn: async (action: Extract<UndoAction, { type: 'remove' }>) => {
            const res = await fetch('/api/ranking/undo-remove', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contentItemId: action.contentItemId }),
            });
            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.error || 'Failed to undo removal');
            }
            return res.json();
        },
        onSuccess: () => {
            popUndo();
            toast.success('Item restored');
            queryClient.invalidateQueries({ queryKey: ['next-comparison'] });
            queryClient.invalidateQueries({ queryKey: ['top-20'] });
            queryClient.invalidateQueries({ queryKey: ['recently-deleted'] });
        },
        onError: (error: Error) => {
            // If the item was permanently deleted, remove it from the undo stack
            if (error.message.includes('permanently deleted') || error.message.includes('not found')) {
                popUndo();
                toast.error('Cannot restore: item was permanently deleted');
            } else {
                toast.error('Failed to restore item');
            }
        },
    });

    const handleUndo = useCallback(() => {
        if (undoStack.length === 0) return;

        const action = undoStack[0];
        if (action.type === 'comparison') {
            undoComparison.mutate(action);
        } else {
            undoRemove.mutate(action);
        }
    }, [undoStack, undoComparison, undoRemove]);

    const isUndoing = undoComparison.isPending || undoRemove.isPending;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
        );
    }

    if (!task || !task.itemA) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
            >
                <CheckCircle className="w-16 h-16 mx-auto text-green-500 mb-4" />
                <h3 className="text-2xl font-bold mb-2">Rankings Complete!</h3>
                <p className="text-muted-foreground mb-6">
                    Your top 20 items are ready to view
                </p>
                <div className="flex gap-3 justify-center">
                    {undoStack.length > 0 && (
                        <Button
                            variant="outline"
                            onClick={handleUndo}
                            disabled={isUndoing}
                        >
                            <Undo2 className="mr-2 w-4 h-4" />
                            Undo ({undoStack.length})
                        </Button>
                    )}
                    <Button asChild size="lg">
                        <Link href="/top-20">
                            <TrendingUp className="mr-2" />
                            View Top 20
                        </Link>
                    </Button>
                </div>
            </motion.div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Priority & Context */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {task.priority === 'HIGH' && (
                        <Badge variant="destructive" className="gap-1">
                            <Zap className="w-3 h-3" />
                            High Priority
                        </Badge>
                    )}
                    {task.priority === 'MEDIUM' && (
                        <Badge variant="secondary">Building Ranking</Badge>
                    )}
                    <span className="text-sm text-muted-foreground">{task.reason}</span>
                </div>
                {undoStack.length > 0 && (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleUndo}
                        disabled={isUndoing}
                    >
                        <Undo2 className="mr-2 w-4 h-4" />
                        Undo ({undoStack.length})
                    </Button>
                )}
            </div>

            {/* Progress Bar */}
            {task.progress !== undefined && (
                <div className="space-y-2">
                    <Progress value={task.progress * 100} className="h-2" />
                    <p className="text-xs text-muted-foreground text-right">
                        {Math.round(task.progress * 100)}% complete
                    </p>
                </div>
            )}

            {/* Question */}
            <div className="text-center py-6">
                <h2 className="text-3xl font-bold mb-2">
                    {task.priority === 'HIGH'
                        ? 'Which would you prioritize?'
                        : 'Which interests you more?'}
                </h2>
                <p className="text-muted-foreground">
                    Click on the item you prefer
                </p>
            </div>

            {/* Comparison Cards */}
            <div className="grid md:grid-cols-2 gap-6">
                <AnimatePresence mode="wait">
                    <ComparisonCard
                        key={task.itemA.id}
                        item={task.itemA}
                        onChoose={() =>
                            recordComparison.mutate({
                                winnerId: task.itemA.id,
                                loserId: task.itemB.id,
                                context: task.context,
                            })
                        }
                        onRemove={() =>
                            removeItem.mutate({
                                contentItemId: task.itemA.id,
                                itemTitle: task.itemA.title,
                            })
                        }
                        disabled={recordComparison.isPending || removeItem.isPending}
                    />
                    <ComparisonCard
                        key={task.itemB.id}
                        item={task.itemB}
                        onChoose={() =>
                            recordComparison.mutate({
                                winnerId: task.itemB.id,
                                loserId: task.itemA.id,
                                context: task.context,
                            })
                        }
                        onRemove={() =>
                            removeItem.mutate({
                                contentItemId: task.itemB.id,
                                itemTitle: task.itemB.title,
                            })
                        }
                        disabled={recordComparison.isPending || removeItem.isPending}
                    />
                </AnimatePresence>
            </div>
        </div>
    );
}

interface ComparisonCardProps {
    item: ContentItemData;
    onChoose: () => void;
    onRemove: () => void;
    disabled: boolean;
}

function ComparisonCard({ item, onChoose, onRemove, disabled }: ComparisonCardProps) {
    const [isHovered, setIsHovered] = useState(false);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="h-full relative"
        >
            {/* Remove button */}
            <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 z-10 h-8 w-8 bg-background/80 hover:bg-destructive hover:text-destructive-foreground"
                onClick={(e) => {
                    e.stopPropagation();
                    onRemove();
                }}
                disabled={disabled}
                title="Remove from ranking"
            >
                <Trash2 className="h-4 w-4" />
            </Button>

            <ContentCard
                item={item}
                variant="tall"
                onClick={!disabled ? onChoose : undefined}
                showCategories={true}
                showTags={true}
                showElo={false}
                showComparisons={false}
                showCreatedAt={false}
                className="h-full"
            >
                {/* Hover Effect Overlay */}
                <AnimatePresence>
                    {isHovered && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-primary/5 flex items-center justify-center"
                        >
                            <div className="bg-primary text-primary-foreground px-6 py-3 rounded-full font-semibold shadow-lg">
                                Choose This
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </ContentCard>
        </motion.div>
    );
}
