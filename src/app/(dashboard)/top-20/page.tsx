import { Suspense } from 'react';
import { getUserId } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, TrendingUp, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { rankingSystem, Top20Filters } from '@/lib/ranking/swiss-elo';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ContentCard } from '@/components/ContentCard';
import { CategoryFilter } from '@/components/CategoryFilter';

export const dynamic = 'force-dynamic';

interface PageProps {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function Top20Page({ searchParams }: PageProps) {
    const userId = await getUserId();
    if (!userId) redirect('/login');

    const params = await searchParams;
    const categoryId = typeof params.category === 'string' ? params.category : undefined;
    const includeSubcategories = params.includeSubcategories !== 'false';

    const filters: Top20Filters = {};
    if (categoryId) {
        filters.categoryIds = [categoryId];
        filters.includeSubcategories = includeSubcategories;
    }

    const workingSet = await rankingSystem.getTop20(userId, filters);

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

            {/* Category Filter */}
            <Suspense fallback={<div className="h-10 animate-pulse bg-muted rounded" />}>
                <CategoryFilter />
            </Suspense>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <Card className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">
                        {categoryId ? 'Filtered Top 20' : 'Top 20'}
                    </div>
                    <div className="text-2xl font-bold">{workingSet.items.length}</div>
                </Card>
                <Card className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">
                        {categoryId ? 'In Category' : 'Total Saved'}
                    </div>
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
                    <ContentCard
                        key={item.id}
                        item={item}
                        rank={index + 1}
                        showCategories={true}
                        showTags={true}
                        showElo={false}
                        showComparisons={true}
                        showCreatedAt={false}
                        totalItems={workingSet.totalUnconsumed}
                        actions={
                            <div className="flex flex-col gap-2 flex-shrink-0">
                                {item.url && (
                                    <Button key="open-button" size="sm" variant="default" asChild>
                                        <a href={item.url} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="w-4 h-4 mr-2" />
                                            Open
                                        </a>
                                    </Button>
                                )}
                                <form key="done-form" action={async () => {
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
                        }
                    />
                ))}
            </div>

            {workingSet.items.length === 0 && (
                <Card className="p-12 text-center">
                    <p className="text-muted-foreground mb-4">
                        {categoryId
                            ? 'No items found in this category.'
                            : 'No items to prioritize yet. Add some content to get started!'}
                    </p>
                    {!categoryId && (
                        <Button asChild>
                            <Link href="/">Add Content</Link>
                        </Button>
                    )}
                </Card>
            )}
        </div>
    );
}
