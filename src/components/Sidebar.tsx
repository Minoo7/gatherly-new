'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
    LayoutDashboard,
    TrendingUp,
    ListOrdered,
    Search,
    Settings,
    PlusCircle,
    Trash2,
    Archive,
    LogOut
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const sidebarItems = [
    {
        title: 'Dashboard',
        href: '/',
        icon: LayoutDashboard,
    },
    {
        title: 'Ranking',
        href: '/ranking',
        icon: TrendingUp,
    },
    {
        title: 'Top 20',
        href: '/top-20',
        icon: ListOrdered,
    },
    {
        title: 'Search',
        href: '/search',
        icon: Search,
    },
    {
        title: 'Recently Deleted',
        href: '/recently-deleted',
        icon: Trash2,
    },
];

export function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();

    const handleLogout = async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/login');
        router.refresh();
    };

    return (
        <div className="flex h-full w-64 flex-col border-r bg-card">
            <div className="p-6">
                <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                    Gatherly
                </h1>
            </div>

            <div className="flex-1 px-4 py-2 space-y-2">
                {sidebarItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link key={item.href} href={item.href}>
                            <Button
                                variant={isActive ? 'secondary' : 'ghost'}
                                className={cn(
                                    'w-full justify-start gap-3',
                                    isActive && 'bg-secondary font-medium'
                                )}
                            >
                                <item.icon className="h-4 w-4" />
                                {item.title}
                            </Button>
                        </Link>
                    );
                })}
            </div>

            <div className="p-4 border-t space-y-2">
                <Link href="/settings">
                    <Button variant="ghost" className="w-full justify-start gap-3">
                        <Settings className="h-4 w-4" />
                        Settings
                    </Button>
                </Link>
                <Button
                    variant="ghost"
                    className="w-full justify-start gap-3 text-muted-foreground hover:text-destructive"
                    onClick={handleLogout}
                >
                    <LogOut className="h-4 w-4" />
                    Logout
                </Button>
            </div>
        </div>
    );
}

