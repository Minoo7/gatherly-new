import { RankingInterface } from '@/components/RankingInterface';

export default function RankingPage() {
    return (
        <div className="container mx-auto py-8 max-w-4xl">
            <div className="mb-8">
                <h1 className="text-3xl font-bold mb-2">Prioritize Content</h1>
                <p className="text-muted-foreground">
                    Help us learn your preferences by choosing between items.
                </p>
            </div>

            <RankingInterface />
        </div>
    );
}
