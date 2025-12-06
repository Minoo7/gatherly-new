'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { X, ChevronRight, Filter } from 'lucide-react';

interface Category {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
    path: string[];
    itemCount: number;
    children: Category[];
}

interface CategoryFilterProps {
    initialCategoryId?: string;
    initialIncludeSubcategories?: boolean;
}

export function CategoryFilter({
    initialCategoryId,
    initialIncludeSubcategories = true,
}: CategoryFilterProps) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const selectedCategoryId = searchParams.get('category') || '';
    const includeSubcategories = searchParams.get('includeSubcategories') !== 'false';

    const { data, isLoading } = useQuery({
        queryKey: ['categories'],
        queryFn: async () => {
            const res = await fetch('/api/categories');
            if (!res.ok) throw new Error('Failed to fetch categories');
            return res.json();
        },
    });

    const categories: Category[] = data?.categories || [];
    const flatCategories: Category[] = data?.flat || [];

    const updateFilters = (categoryId: string, inclSub: boolean) => {
        const params = new URLSearchParams(searchParams.toString());

        if (categoryId) {
            params.set('category', categoryId);
            params.set('includeSubcategories', inclSub.toString());
        } else {
            params.delete('category');
            params.delete('includeSubcategories');
        }

        router.push(`/top-20?${params.toString()}`);
    };

    const handleCategoryChange = (value: string) => {
        updateFilters(value === 'all' ? '' : value, includeSubcategories);
    };

    const handleSubcategoriesChange = (checked: boolean) => {
        updateFilters(selectedCategoryId, checked);
    };

    const clearFilters = () => {
        router.push('/top-20');
    };

    const selectedCategory = flatCategories.find(c => c.id === selectedCategoryId);

    // Render category options with hierarchy indentation
    const renderCategoryOptions = (cats: Category[], depth: number = 0): React.ReactNode[] => {
        const items: React.ReactNode[] = [];

        for (const cat of cats) {
            const indent = '\u00A0\u00A0'.repeat(depth);
            const prefix = depth > 0 ? '└ ' : '';

            items.push(
                <SelectItem key={cat.id} value={cat.id}>
                    <span className="flex items-center gap-1">
                        {indent}{prefix}{cat.name}
                        <span className="text-muted-foreground text-xs">({cat.itemCount})</span>
                    </span>
                </SelectItem>
            );

            if (cat.children.length > 0) {
                items.push(...renderCategoryOptions(cat.children, depth + 1));
            }
        }

        return items;
    };

    return (
        <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <Select value={selectedCategoryId || 'all'} onValueChange={handleCategoryChange}>
                    <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Filter by category" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {isLoading ? (
                            <SelectItem value="loading" disabled>
                                Loading...
                            </SelectItem>
                        ) : categories.length === 0 ? (
                            <SelectItem value="none" disabled>
                                No categories found
                            </SelectItem>
                        ) : (
                            renderCategoryOptions(categories)
                        )}
                    </SelectContent>
                </Select>
            </div>

            {selectedCategoryId && (
                <>
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="includeSubcategories"
                            checked={includeSubcategories}
                            onCheckedChange={handleSubcategoriesChange}
                        />
                        <Label htmlFor="includeSubcategories" className="text-sm cursor-pointer">
                            Include subcategories
                        </Label>
                    </div>

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearFilters}
                        className="text-muted-foreground"
                    >
                        <X className="w-4 h-4 mr-1" />
                        Clear filter
                    </Button>
                </>
            )}

            {selectedCategory && (
                <div className="text-sm text-muted-foreground">
                    Showing: <span className="font-medium">{selectedCategory.name}</span>
                    {selectedCategory.path.length > 1 && (
                        <span className="text-xs ml-1">
                            ({selectedCategory.path.join(' > ')})
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}
