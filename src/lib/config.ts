/**
 * Central configuration module with validation
 * Validates required environment variables and provides typed config
 */

export interface ConfigError {
    key: string;
    message: string;
    setupInstructions?: string;
}

class ConfigurationError extends Error {
    constructor(public errors: ConfigError[]) {
        const errorMessages = errors.map(e => `${e.key}: ${e.message}`).join('\n');
        super(`Configuration errors:\n${errorMessages}`);
        this.name = 'ConfigurationError';
    }
}

interface AppConfig {
    database: {
        url: string;
    };
    ai: {
        openaiApiKey: string | null;
        geminiApiKey: string | null;
        provider: 'openai' | 'gemini';
        isConfigured: boolean;
    };
    storage: {
        blobToken: string | null;
        isConfigured: boolean;
    };
    auth: {
        nextAuthSecret: string;
        nextAuthUrl: string;
    };
    app: {
        publicUrl: string;
    };
}

function validateConfig(): { config: AppConfig; errors: ConfigError[]; warnings: ConfigError[] } {
    const errors: ConfigError[] = [];
    const warnings: ConfigError[] = [];
    const isServer = typeof window === 'undefined';

    // Required: Database
    const databaseUrl = process.env.DATABASE_URL;
    if (isServer && !databaseUrl) {
        errors.push({
            key: 'DATABASE_URL',
            message: 'Database URL is required',
            setupInstructions: 'Set DATABASE_URL in your .env file. If using Docker: postgresql://postgres:password@localhost:5432/gatherly'
        });
    }

    // Required: Auth
    const nextAuthSecret = process.env.NEXTAUTH_SECRET;
    if (isServer && !nextAuthSecret) {
        errors.push({
            key: 'NEXTAUTH_SECRET',
            message: 'Auth secret is required',
            setupInstructions: 'Generate a random secret: openssl rand -base64 32'
        });
    }

    const nextAuthUrl = process.env.NEXTAUTH_URL || 'http://localhost:3001';

    // AI Configuration
    const openaiApiKey = process.env.OPENAI_API_KEY;
    const geminiApiKey = process.env.GEMINI_API_KEY;
    const preferredProvider = process.env.AI_PROVIDER as 'openai' | 'gemini' | undefined;

    let provider: 'openai' | 'gemini' = 'openai';
    let isAiConfigured = false;

    // Determine provider and check configuration
    if (preferredProvider === 'gemini') {
        if (geminiApiKey) {
            provider = 'gemini';
            isAiConfigured = true;
        } else {
            warnings.push({
                key: 'GEMINI_API_KEY',
                message: 'Gemini provider selected but API key not configured',
                setupInstructions: 'Get your API key from https://makersuite.google.com/app/apikey'
            });
        }
    } else if (preferredProvider === 'openai') {
        if (openaiApiKey && !openaiApiKey.startsWith('sk-...')) {
            provider = 'openai';
            isAiConfigured = true;
        } else {
            warnings.push({
                key: 'OPENAI_API_KEY',
                message: 'OpenAI provider selected but API key not configured',
                setupInstructions: 'Get your API key from https://platform.openai.com/api-keys'
            });
        }
    } else {
        // Auto-detect: prefer OpenAI if available, then Gemini
        if (openaiApiKey && !openaiApiKey.startsWith('sk-...')) {
            provider = 'openai';
            isAiConfigured = true;
        } else if (geminiApiKey) {
            provider = 'gemini';
            isAiConfigured = true;
        } else if (isServer) {
            warnings.push({
                key: 'AI_PROVIDER',
                message: 'No AI provider configured - AI features will be disabled',
                setupInstructions: 'Set OPENAI_API_KEY or GEMINI_API_KEY in your .env file'
            });
        }
    }

    // Optional: Vercel Blob Storage
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
    if (isServer && (!blobToken || blobToken.startsWith('vercel_blob_...'))) {
        warnings.push({
            key: 'BLOB_READ_WRITE_TOKEN',
            message: 'Vercel Blob token not configured - file uploads will be disabled',
            setupInstructions: 'Get your token from https://vercel.com/dashboard/stores'
        });
    }

    const publicUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001';

    const config: AppConfig = {
        database: {
            url: databaseUrl || '',
        },
        ai: {
            openaiApiKey: openaiApiKey && !openaiApiKey.startsWith('sk-...') ? openaiApiKey : null,
            geminiApiKey: geminiApiKey || null,
            provider,
            isConfigured: isAiConfigured,
        },
        storage: {
            blobToken: blobToken && !blobToken.startsWith('vercel_blob_...') ? blobToken : null,
            isConfigured: !!blobToken && !blobToken.startsWith('vercel_blob_...'),
        },
        auth: {
            nextAuthSecret: nextAuthSecret || '',
            nextAuthUrl,
        },
        app: {
            publicUrl,
        },
    };

    return { config, errors, warnings };
}

// Validate on module load
const { config, errors, warnings } = validateConfig();

// Log errors and warnings in development (server-side only)
if (typeof window === 'undefined' && process.env.NODE_ENV === 'development') {
    if (errors.length > 0) {
        console.error('\n❌ CONFIGURATION ERRORS:');
        errors.forEach(error => {
            console.error(`\n  ${error.key}: ${error.message}`);
            if (error.setupInstructions) {
                console.error(`  📝 ${error.setupInstructions}`);
            }
        });
        console.error('\n');
    }

    if (warnings.length > 0) {
        console.warn('\n⚠️  CONFIGURATION WARNINGS:');
        warnings.forEach(warning => {
            console.warn(`\n  ${warning.key}: ${warning.message}`);
            if (warning.setupInstructions) {
                console.warn(`  📝 ${warning.setupInstructions}`);
            }
        });
        console.warn('\n');
    }

    if (errors.length === 0 && warnings.length === 0) {
        console.log('\n✅ All configuration validated successfully\n');
    }
}

// Export validated config
export const appConfig = config;

// Export validation results for runtime checks
export const configValidation = {
    hasErrors: errors.length > 0,
    hasWarnings: warnings.length > 0,
    errors,
    warnings,
};

// Helper to check if a feature is available
export function isFeatureAvailable(feature: 'ai' | 'storage'): boolean {
    return appConfig[feature].isConfigured;
}

// Helper to get error message for a feature
export function getFeatureError(feature: 'ai' | 'storage'): string | null {
    if (appConfig[feature].isConfigured) return null;

    const warning = warnings.find(w => {
        if (feature === 'ai') return w.key === 'OPENAI_API_KEY' || w.key === 'GEMINI_API_KEY' || w.key === 'AI_PROVIDER';
        if (feature === 'storage') return w.key === 'BLOB_READ_WRITE_TOKEN';
        return false;
    });

    return warning ? `${warning.message}. ${warning.setupInstructions}` : null;
}
