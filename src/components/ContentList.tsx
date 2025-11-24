'use client';

import { useQuery } from '@tanstack/react-query';
import { FileText, Link as LinkIcon, Video, Image as ImageIcon, Trash2, Check } from 'lucide-react';
import { Button } from './ui/button';
import { toast } from 'sonner';

interface ContentItem {
    id: string;
    title: string;
    summary: string;
    type: string;
    url?: string;
    thumbnailUrl?: string;
    consumed: boolean;
    createdAt: string;
    tags?: { tag: { name: string } }[];
    categories?: { category: { name: string } }[];
}

const typeIcons = {
    link: LinkIcon,
    video: Video,
    image: ImageIcon,
    text: FileText,
    task: FileText,
    idea: FileText,
    recipe: FileText,
    article: FileText,
    audio: FileText,
};

export function ContentList() {
    const { data, isLoading, error } = useQuery({
        queryKey: ['content'],
        queryFn: async () => {
            const res = await fetch('/api/content');
            if (!res.ok) throw new Error('Failed to fetch content');
            return res.json();
        },
    });

    const markConsumed = async (id: string) => {
        try {
            const res = await fetch(`/api/content/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ consumed: true }),
            });

            if (!res.ok) throw new Error('Failed to mark as consumed');

            toast.success('Marked as consumed');
            // Invalidate query to refetch
        } catch (error) {
            toast.error('Failed to update');
        }
    };

    const moveToTrash = async (id: string) => {
        try {
            const res = await fetch(`/api/content/${id}`, {
                method: 'DELETE',
            });

            if (!res.ok) throw new Error('Failed to delete');

            toast.success('Moved to trash');
        } catch (error) {
            toast.error('Failed to delete');
        }
    };

    if (isLoading) {
        return (
            <div className="grid gap-4">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="border rounded-lg p-4 animate-pulse">
                        <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                        <div className="h-3 bg-muted rounded w-full mb-2" />
                        <div className="h-3 bg-muted rounded w-2/3" />
                    </div>
                ))}
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-8 text-muted-foreground">
                <p>Failed to load content</p>
            </div>
        );
    }

    const items = data?.items || [];

    if (items.length === 0) {
        return (
            <div className="text-center py-12 text-muted-foreground border rounded-lg border-dashed">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-lg font-medium">No content yet</p>
                <p className="text-sm mt-1">Add your first item using the form above</p>
            </div>
        );
    }

    return (
        <div className="grid gap-4">
            {items.map((item: ContentItem) => {
                const Icon = typeIcons[item.type as keyof typeof typeIcons] || FileText;

                return (
                    <div
                        key={item.id}
                        className={`border rounded-lg p-4 transition-opacity ${item.consumed ? 'opacity-50' : ''
                            }`}
                    >
                        <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 mt-1">
                                <Icon className="w-5 h-5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-base mb-1 truncate">
                                    {item.url ? (
                                        <a
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="hover:underline"
                                        >
                                            {item.title}
                                        </a>
                                    ) : (
                                        item.title
                                    )}
                                </h3>
                                <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                    {item.summary}
                                </p>
                                <div className="flex flex-wrap gap-1 mb-2">
                                    {item.categories?.map((c) => (
                                        <span
                                            key={c.category.name}
                                            className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded"
                                        >
                                            {c.category.name}
                                        </span>
                                    ))}
                                    {item.tags?.slice(0, 3).map((t) => (
                                        <span
                                            key={t.tag.name}
                                            className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded"
                                        >
                                            #{t.tag.name}
                                        </span>
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Added {new Date(item.createdAt).toLocaleDateString()}
                                </p>
                            </div>
                            <div className="flex flex-col gap-1">
                                {!item.consumed && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => markConsumed(item.id)}
                                        title="Mark as consumed"
                                    >
                                        <Check className="w-4 h-4" />
                                    </Button>
                                )}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => moveToTrash(item.id)}
                                    title="Move to trash"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
