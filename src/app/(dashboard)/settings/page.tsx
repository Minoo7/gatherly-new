'use client';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CheckCircle, XCircle, Settings as SettingsIcon } from 'lucide-react';
import { configValidation, appConfig } from '@/lib/config';

export default function SettingsPage() {
    return (
        <div className="container mx-auto py-8 max-w-4xl space-y-6">
            <div>
                <h1 className="text-3xl font-bold mb-2">Settings</h1>
                <p className="text-muted-foreground">
                    Manage your Gatherly configuration and preferences
                </p>
            </div>

            {/* Configuration Status */}
            <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <SettingsIcon className="w-5 h-5" />
                    Configuration Status
                </h2>

                <div className="space-y-3">
                    {/* Database */}
                    <ConfigItem
                        label="Database"
                        value={appConfig.database.url}
                        configured={!!appConfig.database.url}
                    />

                    {/* OpenAI */}
                    <ConfigItem
                        label="OpenAI API Key"
                        value={appConfig.ai.openaiApiKey ? '••••••••' : 'Not configured'}
                        configured={appConfig.ai.isConfigured}
                        warning={!appConfig.ai.isConfigured ? 'AI features disabled' : undefined}
                    />

                    {/* Vercel Blob */}
                    <ConfigItem
                        label="Vercel Blob Storage"
                        value={appConfig.storage.blobToken ? '••••••••' : 'Not configured'}
                        configured={appConfig.storage.isConfigured}
                        warning={!appConfig.storage.isConfigured ? 'File uploads disabled' : undefined}
                    />

                    {/* Auth */}
                    <ConfigItem
                        label="NextAuth Secret"
                        value={appConfig.auth.nextAuthSecret ? '••••••••' : 'Not configured'}
                        configured={!!appConfig.auth.nextAuthSecret}
                    />
                </div>

                {configValidation.hasWarnings && (
                    <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md">
                        <p className="text-sm text-amber-900 dark:text-amber-100 font-medium mb-2">
                            Configuration Warnings:
                        </p>
                        <ul className="text-sm text-amber-800 dark:text-amber-200 space-y-1 list-disc list-inside">
                            {configValidation.warnings.map((w) => (
                                <li key={w.key}>
                                    {w.key}: {w.message}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </Card>

            {/* User Preferences */}
            <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">User Preferences</h2>
                <p className="text-sm text-muted-foreground">
                    User preferences coming soon...
                </p>
            </Card>

            {/* Data Management */}
            <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4 text-destructive">Danger Zone</h2>
                <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 border border-destructive/20 rounded-md">
                        <div>
                            <h3 className="font-medium">Export Data</h3>
                            <p className="text-sm text-muted-foreground">
                                Download all your content as JSON
                            </p>
                        </div>
                        <Button variant="outline" disabled>
                            Export (Coming Soon)
                        </Button>
                    </div>
                    <div className="flex items-center justify-between p-3 border border-destructive/20 rounded-md">
                        <div>
                            <h3 className="font-medium">Clear All Data</h3>
                            <p className="text-sm text-muted-foreground">
                                Permanently delete all content (cannot be undone)
                            </p>
                        </div>
                        <Button variant="destructive" disabled>
                            Clear (Coming Soon)
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
}

function ConfigItem({
    label,
    value,
    configured,
    warning,
}: {
    label: string;
    value: string;
    configured: boolean;
    warning?: string;
}) {
    return (
        <div className="flex items-center justify-between py-2 border-b last:border-0">
            <div className="flex-1">
                <div className="flex items-center gap-2">
                    <span className="font-medium">{label}</span>
                    {configured ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                        <XCircle className="w-4 h-4 text-muted-foreground" />
                    )}
                </div>
                {warning && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {warning}
                    </p>
                )}
            </div>
            <span className="text-sm text-muted-foreground font-mono">{value}</span>
        </div>
    );
}
