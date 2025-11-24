import OpenAI from 'openai';
import { appConfig, getFeatureError } from '@/lib/config';

// Only create OpenAI client if API key is configured
let openai: OpenAI | null = null;

if (appConfig.ai.openaiApiKey) {
    openai = new OpenAI({ apiKey: appConfig.ai.openaiApiKey });
}

export class EmbeddingError extends Error {
    constructor(message: string, public readonly instructions?: string) {
        super(message);
        this.name = 'EmbeddingError';
    }
}

export async function generateEmbedding(text: string): Promise<number[]> {
    if (!text) return [];

    // Check if OpenAI is configured
    if (!openai) {
        const errorMessage = getFeatureError('ai');
        throw new EmbeddingError(
            'OpenAI API key not configured',
            errorMessage || 'Please set OPENAI_API_KEY in your .env file'
        );
    }

    try {
        // Truncate text to avoid token limits (approx 8000 tokens)
        const truncatedText = text.substring(0, 30000);

        const response = await openai.embeddings.create({
            model: 'text-embedding-3-small',
            input: truncatedText,
            encoding_format: 'float',
        });

        return response.data[0].embedding;
    } catch (error: any) {
        // Handle OpenAI API errors
        if (error?.status === 401) {
            throw new EmbeddingError(
                'Invalid OpenAI API key',
                'Your OPENAI_API_KEY appears to be invalid. Please check it at https://platform.openai.com/api-keys'
            );
        }

        if (error?.status === 429) {
            throw new EmbeddingError(
                'OpenAI rate limit exceeded',
                'You have exceeded your OpenAI API quota. Please check your usage at https://platform.openai.com/usage'
            );
        }

        throw new EmbeddingError(
            `Failed to generate embedding: ${error?.message || 'Unknown error'}`,
            'Please check your OpenAI API configuration'
        );
    }
}

