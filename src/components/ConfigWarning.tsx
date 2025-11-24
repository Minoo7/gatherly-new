'use client';

import { AlertCircle, ExternalLink } from 'lucide-react';
import { ConfigError } from '@/lib/config';

interface ConfigWarningProps {
    warnings: ConfigError[];
}

export function ConfigWarning({ warnings }: ConfigWarningProps) {
    // Only show in development and if there are warnings
    if (process.env.NODE_ENV !== 'development' || warnings.length === 0) {
        return null;
    }

    return (
        <div className="bg-amber-50 dark:bg-amber-950 border-b border-amber-200 dark:border-amber-800">
            <div className="container mx-auto px-6 py-3">
                <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                        <h3 className="font-semibold text-amber-900 dark:text-amber-100 text-sm">
                            Configuration Warnings
                        </h3>
                        <div className="mt-1 space-y-1">
                            {warnings.map((warning) => (
                                <div key={warning.key} className="text-sm text-amber-800 dark:text-amber-200">
                                    <span className="font-medium">{warning.key}:</span> {warning.message}
                                    {warning.setupInstructions && (
                                        <div className="text-xs mt-0.5 text-amber-700 dark:text-amber-300">
                                            💡 {warning.setupInstructions}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <a
                            href="https://github.com/yourusername/gatherly#setup"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-2 text-xs text-amber-700 dark:text-amber-300 hover:underline"
                        >
                            View setup guide
                            <ExternalLink className="w-3 h-3" />
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
