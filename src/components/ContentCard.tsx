'use client';

import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ExternalLink, Check, Trash2, Pencil } from 'lucide-react';
import { Children, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { getConfidenceResult, type ConfidenceLevel } from '@/lib/ranking/confidence';

export interface ContentItemData {
    id: string;
    title: string;
    summary: string;
    type: string;
    url?: string | null;
    thumbnailUrl?: string | null;
    consumed?: boolean;
    eloRating?: number;
    comparisons?: number;
    categories?: { category: { id?: string; name: string; slug?: string } }[];
    tags?: { tag: { id?: string; name: string; slug?: string } }[];
    createdAt?: string | Date;
}

interface ContentCardProps {
    item: ContentItemData;
    /** Layout variant: 'list' for horizontal row, 'tall' for vertical card */
    variant?: 'list' | 'tall';
    /** Optional rank number (for top 20) */
    rank?: number;
    /** Callback when marking item as consumed */
    onMarkConsumed?: (id: string) => void;
    /** Callback when deleting/trashing item */
    onDelete?: (id: string) => void;
    /** Callback when editing item */
    onEdit?: (item: ContentItemData) => void;
    /** Click handler for the entire card (used in ranking comparison) */
    onClick?: () => void;
    /** Show categories (default: true) */
    showCategories?: boolean;
    /** Show tags (default: true) */
    showTags?: boolean;
    /** Show ELO rating (default: false) */
    showElo?: boolean;
    /** Show comparison count (default: false) */
    showComparisons?: boolean;
    /** Show created date (default: true when showElo/showComparisons are false) */
    showCreatedAt?: boolean;
    /**
     * Total items in the ranking pool.
     * Used for calculating confidence score. If not provided, falls back to comparison count threshold.
     */
    totalItems?: number;
    /** Custom actions slot */
    actions?: ReactNode;
    /** Additional className for the card */
    className?: string;
    /** Children to render inside the card (e.g., hover overlays) */
    children?: ReactNode;
}

export function ContentCard({
    item,
    variant = 'list',
    rank,
    onMarkConsumed,
    onDelete,
    onEdit,
    onClick,
    showCategories = true,
    showTags = true,
    showElo = false,
    showComparisons = false,
    showCreatedAt,
    totalItems,
    actions,
    className,
    children,
}: ContentCardProps) {
    // Default showCreatedAt to true only when no ranking metadata is shown
    const shouldShowCreatedAt = showCreatedAt ?? (!showElo && !showComparisons);

    const isTall = variant === 'tall';

    // Determine if we have any categories/tags to show
    const hasCategoriesToShow = showCategories && item.categories && item.categories.length > 0;
    const hasTagsToShow = showTags && item.tags && item.tags.length > 0;
    const hasCategoriesOrTags = hasCategoriesToShow || hasTagsToShow;

    // Determine if we have ranking metadata to show
    const hasRankingMetadata =
        (showElo && item.eloRating !== undefined) ||
        (showComparisons && item.comparisons !== undefined);

    return (
        <Card
            className={cn(
                'transition-shadow relative overflow-hidden',
                isTall ? 'p-6 h-full flex flex-col' : 'p-4 hover:shadow-md',
                onClick && 'cursor-pointer hover:shadow-xl',
                item.consumed && 'opacity-50',
                className
            )}
            onClick={onClick}
        >
            <div className={cn(
                isTall ? 'flex flex-col h-full' : 'flex items-start gap-4'
            )}>
                {/* Rank Number (if provided) - only in list variant */}
                {!isTall && rank !== undefined && (
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-xl font-bold text-primary">
                            #{rank}
                        </span>
                    </div>
                )}

                {/* Thumbnail */}
                {item.thumbnailUrl && (
                    <div className={cn(
                        'rounded-lg overflow-hidden bg-muted flex-shrink-0',
                        isTall
                            ? 'relative w-full h-48 mb-4'
                            : 'w-24 h-24'
                    )}>
                        <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                        />
                    </div>
                )}

                {/* Content */}
                <div className={cn(
                    'min-w-0',
                    isTall ? 'flex flex-col flex-1' : 'flex-1'
                )}>
                    {/* Type Badge + Title */}
                    <div className={cn(
                        isTall ? 'mb-3' : 'flex items-start gap-2 mb-2'
                    )}>
                        <Badge variant="outline" className={cn(
                            'flex-shrink-0',
                            isTall && 'w-fit mb-2'
                        )}>
                            {item.type}
                        </Badge>
                        <h3 className={cn(
                            'font-semibold text-lg',
                            isTall ? 'line-clamp-2' : 'line-clamp-1'
                        )}>
                            {!isTall && item.url ? (
                                <a
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:underline"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    {item.title}
                                </a>
                            ) : (
                                item.title
                            )}
                        </h3>
                    </div>

                    {/* Summary */}
                    <p className={cn(
                        'text-sm text-muted-foreground mb-2',
                        isTall ? 'line-clamp-3 flex-grow' : 'line-clamp-2'
                    )}>
                        {item.summary}
                    </p>

                    {/* Categories and Tags */}
                    {hasCategoriesOrTags && (
                        <div className={cn(
                            'flex flex-wrap gap-1',
                            isTall ? 'mb-4' : 'mb-2'
                        )}>
                            {hasCategoriesToShow && item.categories?.map((c, idx) => (
                                <Link
                                    key={c.category.id || `category-${idx}-${c.category.name}`}
                                    href={`/search?category=${c.category.slug || c.category.name.toLowerCase()}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded hover:underline hover:opacity-80 transition-opacity"
                                >
                                    {c.category.name}
                                </Link>
                            ))}
                            {hasTagsToShow && (
                                <>
                                    {item.tags?.slice(0, 3).map((t, idx) => (
                                        <Link
                                            key={t.tag.id || `tag-${idx}-${t.tag.name}`}
                                            href={`/search?tag=${t.tag.slug || t.tag.name.toLowerCase()}`}
                                            onClick={(e) => e.stopPropagation()}
                                            className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded hover:underline hover:opacity-80 transition-opacity"
                                        >
                                            #{t.tag.name}
                                        </Link>
                                    ))}
                                    {item.tags && item.tags.length > 3 && (
                                        <span className="text-xs bg-muted/50 text-muted-foreground px-2 py-0.5 rounded">
                                            +{item.tags.length - 3} more
                                        </span>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {/* Ranking Metadata (ELO, comparisons) */}
                    {hasRankingMetadata && (
                        <div className={cn(
                            'flex items-center gap-2 text-xs text-muted-foreground',
                            isTall && 'mt-auto'
                        )}>
                            {showElo && item.eloRating !== undefined && (
                                <>
                                    <span>ELO: {Math.round(item.eloRating)}</span>
                                    {showComparisons && item.comparisons !== undefined && <span>•</span>}
                                </>
                            )}
                            {showComparisons && item.comparisons !== undefined && (
                                <>
                                    <span>{item.comparisons} comparisons</span>
                                    {(() => {
                                        // Use confidence module if totalItems is available
                                        const confidence = totalItems
                                            ? getConfidenceResult(item.comparisons, totalItems)
                                            : null;

                                        if (confidence) {
                                            if (confidence.level === 'low') {
                                                return (
                                                    <>
                                                        <span>•</span>
                                                        <Badge variant="secondary" className="text-xs">
                                                            Low confidence
                                                        </Badge>
                                                    </>
                                                );
                                            }
                                            // Optionally show high confidence badge
                                            // if (confidence.level === 'high') { ... }
                                        }
                                        return null;
                                    })()}
                                </>
                            )}
                        </div>
                    )}

                    {/* Created date (when no ranking metadata shown) */}
                    {shouldShowCreatedAt && !hasRankingMetadata && item.createdAt && (
                        <p className="text-xs text-muted-foreground">
                            Added {item.createdAt instanceof Date
                                ? item.createdAt.toLocaleDateString()
                                : new Date(item.createdAt).toLocaleDateString()}
                        </p>
                    )}
                </div>

                {/* Actions - only in list variant */}
                {!isTall && (
                    actions ? (
                        Children.toArray(actions)
                    ) : (
                        <div className="flex flex-col gap-1 flex-shrink-0">
                            {item.url && (
                                <Button size="sm" variant="default" asChild>
                                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="w-4 h-4" />
                                    </a>
                                </Button>
                            )}
                            {onEdit && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onEdit(item)}
                                    title="Edit"
                                >
                                    <Pencil className="w-4 h-4" />
                                </Button>
                            )}
                            {!item.consumed && onMarkConsumed && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onMarkConsumed(item.id)}
                                    title="Mark as consumed"
                                >
                                    <Check className="w-4 h-4" />
                                </Button>
                            )}
                            {onDelete && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onDelete(item.id)}
                                    title="Move to trash"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            )}
                        </div>
                    )
                )}
            </div>

            {/* Children (e.g., hover overlays for ranking) */}
            {children}
        </Card>
    );
}