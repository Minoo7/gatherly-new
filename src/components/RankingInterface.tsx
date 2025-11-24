'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, TrendingUp, Zap } from 'lucide-react';
import Link from 'next/link';

export function RankingInterface() {
    const queryClient = useQueryClient();

    const { data: task, isLoading } = useQuery({
        queryKey: ['next-comparison'],
        queryFn: async () => {
            const res = await fetch('/api/ranking/next');
            if (!res.ok) throw new Error('Failed to fetch comparison');
            return res.json();
        },
    });

    const recordComparison = useMutation({
        mutationFn: async ({ winnerId, loserId }: { winnerId: string; loserId: string }) => {
            const res = await fetch('/api/ranking/compare', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ winnerId, loserId }),
            });
            if (!res.ok) throw new Error('Failed to record comparison');
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['next-comparison'] });
            queryClient.invalidateQueries({ queryKey: ['top-20'] });
        },
    });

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
                <h3 className="text-2xl font-bold mb-2">Rankings Complete! 🎉</h3>
                <p className="text-muted-foreground mb-6">
                    Your top 20 items are ready to view
                </p>
                <Button asChild size="lg">
                    <Link href="/top-20">
                        <TrendingUp className="mr-2" />
                        View Top 20
                    </Link>
                </Button>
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
                            })
                        }
                        disabled={recordComparison.isPending}
                    />
                    <ComparisonCard
                        key={task.itemB.id}
                        item={task.itemB}
                        onChoose={() =>
                            recordComparison.mutate({
                                winnerId: task.itemB.id,
                                loserId: task.itemA.id,
                            })
                        }
                        disabled={recordComparison.isPending}
                    />
                </AnimatePresence>
            </div>
        </div>
    );
}

interface ComparisonCardProps {
    item: any;
    onChoose: () => void;
    disabled: boolean;
}

function ComparisonCard({ item, onChoose, disabled }: ComparisonCardProps) {
    const [isHovered, setIsHovered] = useState(false);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        >
            <Card
                className="p-6 cursor-pointer hover:shadow-xl transition-all relative overflow-hidden h-full flex flex-col"
                onClick={!disabled ? onChoose : undefined}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                {/* Thumbnail */}
                {item.thumbnailUrl && (
                    <div className="relative w-full h-48 mb-4 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                        <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                        />
                    </div>
                )}

                {/* Content Type Badge */}
                <Badge variant="outline" className="mb-3 w-fit">
                    {item.type}
                </Badge>

                {/* Title */}
                <h3 className="font-semibold text-lg mb-2 line-clamp-2">{item.title}</h3>

                {/* Summary */}
                <p className="text-sm text-muted-foreground line-clamp-3 mb-4 flex-grow">
                    {item.summary}
                </p>

                {/* Tags */}
                {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                        {item.tags.slice(0, 3).map((tag: any) => (
                            <span
                                key={tag.tag.id}
                                className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs"
                            >
                                {tag.tag.name}
                            </span>
                        ))}
                        {item.tags.length > 3 && (
                            <span className="px-2 py-1 bg-secondary/50 text-secondary-foreground rounded-md text-xs">
                                +{item.tags.length - 3} more
                            </span>
                        )}
                    </div>
                )}

                {/* Stats */}
                <div className="flex items-center justify-between text-sm text-muted-foreground mt-auto">
                    <span>ELO: {Math.round(item.eloRating)}</span>
                    <span>{item.comparisons} comparisons</span>
                </div>

                {/* Hover Effect */}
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
            </Card>
        </motion.div>
    );
}
