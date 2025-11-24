import { AddContentForm } from '@/components/AddContentForm';
import { ContentList } from '@/components/ContentList';

export default function DashboardPage() {
    return (
        <div className="container mx-auto py-8 max-w-4xl">
            <div className="mb-8">
                <h1 className="text-3xl font-bold mb-2">Gatherly</h1>
                <p className="text-muted-foreground">
                    Your personal content management system.
                </p>
            </div>

            <div className="mb-8">
                <AddContentForm />
            </div>

            <div className="grid gap-4">
                <h2 className="text-xl font-semibold">Recent Content</h2>
                <ContentList />
            </div>
        </div>
    );
}
