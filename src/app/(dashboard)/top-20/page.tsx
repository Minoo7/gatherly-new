
import { getUserId } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, TrendingUp, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { rankingSystem } from '@/lib/ranking/swiss-elo';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export const dynamic = 'force-dynamic';

export default async function Top20Page() {
    const userId = await getUserId();
    if (!userId) redirect('/login');

    const workingSet = await rankingSystem.getTop20(userId);

    return (
        <div className="container mx-auto py-8 max-w-4xl space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold mb-2">Your Top 20</h1>
                    <p className="text-muted-foreground">
                        Your highest priority items, ranked by preference
                    </p>
                </div>
                {workingSet.needsRefinement && (
                    <Button asChild>
                        <Link href="/ranking">
                            <TrendingUp className="mr-2 w-4 h-4" />
                            Refine Rankings
                        </Link>
                    </Button>
                )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <Card className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">Top 20</div>
                    <div className="text-2xl font-bold">{workingSet.items.length}</div>
                </Card>
                <Card className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">Total Saved</div>
                    <div className="text-2xl font-bold">{workingSet.totalUnconsumed}</div>
                </Card>
                <Card className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">Ranking Status</div>
                    <div className="text-2xl font-bold">
                        {workingSet.needsRefinement ? (
                            <Badge variant="outline">Needs Refinement</Badge>
                        ) : (
                            <Badge variant="default">Complete</Badge>
                        )}
                    </div>
                </Card>
            </div>

            {/* Top 20 List */}
            <div className="space-y-3">
                {workingSet.items.map((item, index) => (
                    <Card key={item.id} className="p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-start gap-4">
                            {/* Rank Number */}
                            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                                <span className="text-xl font-bold text-primary">
                                    #{index + 1}
                                </span>
                            </div>

                            {/* Thumbnail */}
                            {item.thumbnailUrl && (
                                <div className="flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden bg-muted">
                                    <img
                                        src={item.thumbnailUrl}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            )}

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-start gap-2 mb-2">
                                    <Badge variant="outline" className="flex-shrink-0">
                                        {item.type}
                                    </Badge>
                                    <h3 className="font-semibold text-lg line-clamp-1">{item.title}</h3>
                                </div>
                                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                                    {item.summary}
                                </p>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <span>ELO: {Math.round(item.eloRating)}</span>
                                    <span>•</span>
                                    <span>{item.comparisons} comparisons</span>
                                    {item.comparisons < 10 && (
                                        <>
                                            <span>•</span>
                                            <Badge variant="secondary" className="text-xs">
                                                Low confidence
                                            </Badge>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex flex-col gap-2 flex-shrink-0">
                                {item.url && (
                                    <Button size="sm" variant="default" asChild>
                                        <a href={item.url} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="w-4 h-4 mr-2" />
                                            Open
                                        </a>
                                    </Button>
                                )}
                                <form action={async () => {
                                    'use server';
                                    await rankingSystem.markConsumed(item.id, userId);
                                    revalidatePath('/top-20');
                                }}>
                                    <Button size="sm" variant="outline" type="submit">
                                        <Check className="w-4 h-4 mr-2" />
                                        Done
                                    </Button>
                                </form>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            {workingSet.items.length === 0 && (
                <Card className="p-12 text-center">
                    <p className="text-muted-foreground mb-4">
                        No items to prioritize yet. Add some content to get started!
                    </p>
                    <Button asChild>
                        <Link href="/">Add Content</Link>
                    </Button>
                </Card>
            )}
        </div>
    );
}
