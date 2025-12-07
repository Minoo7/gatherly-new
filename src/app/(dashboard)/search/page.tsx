'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SearchBar } from '@/components/SearchBar';
import { ContentCard, type ContentItemData } from '@/components/ContentCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

function SearchResults() {
    const searchParams = useSearchParams();
    const router = useRouter();
    
    const query = searchParams.get('q');
    const tags = searchParams.get('tags') || searchParams.get('tag');
    const categories = searchParams.get('categories') || searchParams.get('category');
    
    const hasFilters = !!(query || tags || categories);

    const { data: results, isLoading } = useQuery<ContentItemData[]>({
        queryKey: ['search', query, tags, categories],
        queryFn: async () => {
            if (!hasFilters) return [];
            
            const params = new URLSearchParams();
            if (query) params.set('q', query);
            if (tags) params.set('tags', tags);
            if (categories) params.set('categories', categories);
            
            const res = await fetch(`/api/search?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to search');
            return res.json();
        },
        enabled: hasFilters,
    });

    const clearFilters = () => {
        router.push('/search');
    };

    const removeFilter = (key: string) => {
        const params = new URLSearchParams(searchParams);
        params.delete(key);
        // Handle synonyms/singulary/plural variations
        if (key === 'tags') params.delete('tag');
        if (key === 'categories') params.delete('category');
        
        router.push(params.toString() ? `/search?${params.toString()}` : '/search');
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4">
                <h1 className="text-3xl font-bold">Search</h1>
                <SearchBar />
            </div>

            {!hasFilters && (
                <div className="text-center py-12 text-muted-foreground border rounded-lg border-dashed">
                    <p className="text-lg font-medium">Enter a search query to find content</p>
                    <p className="text-sm mt-1">Search by title, summary, or filter by tags/categories</p>
                </div>
            )}

            {isLoading && (
                <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
            )}

            {hasFilters && results && (
                <div className="space-y-4">
                    <div className="flex flex-wrap gap-2 items-center pb-2 border-b">
                        <p className="text-muted-foreground mr-2">
                            Found {results.length} result{results.length !== 1 && 's'}
                        </p>
                        
                        {query && (
                            <Badge variant="secondary" className="gap-1 pr-1 pl-2">
                                Text: &quot;{query}&quot;
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-4 w-4 rounded-full hover:bg-muted-foreground/20 ml-1" 
                                    onClick={() => removeFilter('q')}
                                >
                                    <X className="h-3 w-3" />
                                    <span className="sr-only">Remove query</span>
                                </Button>
                            </Badge>
                        )}
                        
                        {tags && (
                            <Badge variant="secondary" className="gap-1 pr-1 pl-2">
                                Tag: #{tags}
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-4 w-4 rounded-full hover:bg-muted-foreground/20 ml-1" 
                                    onClick={() => removeFilter('tags')}
                                >
                                    <X className="h-3 w-3" />
                                    <span className="sr-only">Remove tags</span>
                                </Button>
                            </Badge>
                        )}
                        
                        {categories && (
                            <Badge variant="secondary" className="gap-1 pr-1 pl-2">
                                Category: {categories}
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-4 w-4 rounded-full hover:bg-muted-foreground/20 ml-1" 
                                    onClick={() => removeFilter('categories')}
                                >
                                    <X className="h-3 w-3" />
                                    <span className="sr-only">Remove categories</span>
                                </Button>
                            </Badge>
                        )}

                        <Button variant="ghost" size="sm" className="h-6 text-xs ml-auto" onClick={clearFilters}>
                            Clear all
                        </Button>
                    </div>

                    <div className="grid gap-4">
                        {results.map((item) => (
                            <ContentCard key={item.id} item={item} />
                        ))}
                    </div>

                    {results.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                            No results found matching your filters.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function SearchPage() {
    return (
        <div className="container mx-auto py-8 max-w-4xl">
            <Suspense fallback={<div>Loading...</div>}>
                <SearchResults />
            </Suspense>
        </div>
    );
}