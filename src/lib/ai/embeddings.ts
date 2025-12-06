import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { appConfig, getFeatureError } from '@/lib/config';

// Initialize AI clients
let openai: OpenAI | null = null;
let gemini: GoogleGenerativeAI | null = null;

if (appConfig.ai.provider === 'openai' && appConfig.ai.openaiApiKey) {
    openai = new OpenAI({ apiKey: appConfig.ai.openaiApiKey });
} else if (appConfig.ai.provider === 'gemini' && appConfig.ai.geminiApiKey) {
    gemini = new GoogleGenerativeAI(appConfig.ai.geminiApiKey);
}

export class EmbeddingError extends Error {
    constructor(message: string, public readonly instructions?: string) {
        super(message);
        this.name = 'EmbeddingError';
    }
}

export async function generateEmbedding(text: string): Promise<number[]> {
    if (!text) return [];

    // Check if AI is configured
    if (!appConfig.ai.isConfigured) {
        const errorMessage = getFeatureError('ai');
        throw new EmbeddingError(
            'AI provider not configured',
            errorMessage || 'Please set OPENAI_API_KEY or GEMINI_API_KEY in your .env file'
        );
    }

    try {
        // Truncate text to avoid token limits (approx 8000 tokens)
        const truncatedText = text.substring(0, 30000);

        if (appConfig.ai.provider === 'openai' && openai) {
            const response = await openai.embeddings.create({
                model: 'text-embedding-3-small',
                input: truncatedText,
                encoding_format: 'float',
            });
            return response.data[0].embedding;
        } else if (appConfig.ai.provider === 'gemini' && gemini) {
            const model = gemini.getGenerativeModel({ model: 'gemini-embedding-001' });
            const result = await model.embedContent({
                content: { parts: [{ text: truncatedText }], role: 'user' },
                outputDimensionality: 1536,
            });
            return result.embedding.values;
        } else {
            throw new Error('Selected AI provider is not initialized');
        }

    } catch (error: any) {
        // Handle OpenAI API errors
        if (error?.status === 401) {
            throw new EmbeddingError(
                'Invalid API key',
                'Your API key appears to be invalid. Please check your configuration.'
            );
        }

        if (error?.status === 429) {
            throw new EmbeddingError(
                'Rate limit exceeded',
                'You have exceeded your AI provider API quota.'
            );
        }

        throw new EmbeddingError(
            `Failed to generate embedding: ${error?.message || 'Unknown error'}`,
            'Please check your AI provider configuration'
        );
    }
}

