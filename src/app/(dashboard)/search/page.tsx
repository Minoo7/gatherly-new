'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SearchBar } from '@/components/SearchBar';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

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

            {isLoading && (
                <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
            )}

            {results && (
                <div className="space-y-4">
                    <p className="text-muted-foreground">
                        Found {results.length} results for "{query}"
                    </p>

                    {results.map((item: any) => (
                        <Card key={item.id} className="p-4 hover:shadow-md transition-shadow">
                            <div className="flex items-start gap-4">
                                {item.thumbnailUrl && (
                                    <div className="flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden bg-muted">
                                        <img
                                            src={item.thumbnailUrl}
                                            alt={item.title}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start gap-2 mb-2">
                                        <Badge variant="outline">{item.type}</Badge>
                                        <h3 className="font-semibold text-lg line-clamp-1">{item.title}</h3>
                                    </div>
                                    <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                        {item.summary}
                                    </p>
                                    {item.url && (
                                        <Button size="sm" variant="link" className="p-0 h-auto" asChild>
                                            <a href={item.url} target="_blank" rel="noopener noreferrer">
                                                <ExternalLink className="w-3 h-3 mr-1" />
                                                Open Link
                                            </a>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </Card>
                    ))}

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
