'use client';

import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, CheckCircle, XCircle, Globe, Brain, Tags } from 'lucide-react';

interface ProcessingItem {
    id: string;
    title: string;
    status: string;
    error?: string | null;
}

const statusConfig: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
    pending: {
        label: 'Queued',
        icon: <Loader2 className="w-4 h-4 animate-spin" />,
        color: 'bg-gray-100 text-gray-700',
    },
    scraping: {
        label: 'Fetching content...',
        icon: <Globe className="w-4 h-4 animate-pulse" />,
        color: 'bg-blue-100 text-blue-700',
    },
    embedding: {
        label: 'Generating embeddings...',
        icon: <Brain className="w-4 h-4 animate-pulse" />,
        color: 'bg-purple-100 text-purple-700',
    },
    categorizing: {
        label: 'AI categorizing...',
        icon: <Tags className="w-4 h-4 animate-pulse" />,
        color: 'bg-amber-100 text-amber-700',
    },
    complete: {
        label: 'Complete',
        icon: <CheckCircle className="w-4 h-4" />,
        color: 'bg-green-100 text-green-700',
    },
    error: {
        label: 'Error',
        icon: <XCircle className="w-4 h-4" />,
        color: 'bg-red-100 text-red-700',
    },
};

function ProcessingItemCard({ item }: { item: ProcessingItem }) {
    const config = statusConfig[item.status] || statusConfig.pending;

    return (
        <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <div className={`p-2 rounded-full ${config.color}`}>
                {config.icon}
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.title}</p>
                <p className="text-xs text-muted-foreground">{config.label}</p>
            </div>
            {item.status === 'error' && item.error && (
                <Badge variant="destructive" className="text-xs">
                    {item.error.substring(0, 30)}...
                </Badge>
            )}
        </div>
    );
}

export function ProcessingProgress() {
    const { data, isLoading } = useQuery({
        queryKey: ['processing-status'],
        queryFn: async () => {
            const res = await fetch('/api/content/status');
            if (!res.ok) throw new Error('Failed to fetch status');
            return res.json();
        },
        refetchInterval: (query) => {
            // Only poll when there are items actively processing
            const count = query?.state?.data?.count ?? 0;
            if (count === 0) {
                return false; // Stop polling when no items processing
            }
            return 2000; // Poll every 2 seconds while processing (was 1s, reduced for less noise)
        },
        refetchIntervalInBackground: false,
        staleTime: 1000, // Consider data fresh for 1 second
    });

    if (isLoading || !data?.processing?.length) {
        return null;
    }

    return (
        <Card className="p-4 mb-4 border-blue-200 bg-blue-50/50">
            <div className="flex items-center gap-2 mb-3">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                <h3 className="font-semibold text-sm text-blue-900">
                    Processing {data.count} item{data.count > 1 ? 's' : ''}...
                </h3>
            </div>
            <div className="space-y-2">
                {data.processing.map((item: ProcessingItem) => (
                    <ProcessingItemCard key={item.id} item={item} />
                ))}
            </div>
        </Card>
    );
}

// Hook to track a specific item's progress
export function useProcessingStatus(itemId: string | null) {
    return useQuery({
        queryKey: ['processing-status', itemId],
        queryFn: async () => {
            if (!itemId) return null;
            const res = await fetch(`/api/content/status?id=${itemId}`);
            if (!res.ok) throw new Error('Failed to fetch status');
            return res.json();
        },
        enabled: !!itemId,
        refetchInterval: (data) => {
            // Stop polling when complete or error
            if (data?.state?.data?.isComplete || data?.state?.data?.isError) {
                return false;
            }
            return 500; // Poll every 500ms while processing
        },
    });
}
