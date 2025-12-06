'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SearchBar } from '@/components/SearchBar';
import { ContentCard } from '@/components/ContentCard';

function SearchResults() {
    const searchParams = useSearchParams();
    const query = searchParams.get('q');

    const { data: results, isLoading } = useQuery({
        queryKey: ['search', query],
        queryFn: async () => {
            if (!query) return [];
            const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            if (!res.ok) throw new Error('Failed to search');
            return res.json();
        },
        enabled: !!query,
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4">
                <h1 className="text-3xl font-bold">Search</h1>
                <SearchBar />
            </div>

            {!query && (
                <div className="text-center py-12 text-muted-foreground border rounded-lg border-dashed">
                    <p className="text-lg font-medium">Enter a search query to find content</p>
                    <p className="text-sm mt-1">Search by title, summary, or content</p>
                </div>
            )}

            {isLoading && (
                <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
            )}

            {query && results && (
                <div className="space-y-4">
                    <p className="text-muted-foreground">
                        Found {results.length} results for "{query}"
                    </p>

                    <div className="grid gap-4">
                        {results.map((item: any) => (
                            <ContentCard key={item.id} item={item} />
                        ))}
                    </div>

                    {results.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                            No results found.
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
