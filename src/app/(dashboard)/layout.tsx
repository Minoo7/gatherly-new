import { Sidebar } from '@/components/Sidebar';
import { ConfigWarning } from '@/components/ConfigWarning';
import { configValidation } from '@/lib/config';

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex h-screen bg-background">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <ConfigWarning warnings={configValidation.warnings} />
                <main className="flex-1 overflow-y-auto">
                    {children}
                </main>
            </div>
        </div>
    );
}
