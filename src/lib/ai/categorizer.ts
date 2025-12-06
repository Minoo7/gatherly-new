import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '@/lib/db';
import { contentItems, userCorrections, categories, tags, type Tag, type Category, type UserCorrection } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { findSimilarItems } from './similarity';
import { appConfig } from '@/lib/config';

// Initialize AI clients
let openai: OpenAI | null = null;
let gemini: GoogleGenerativeAI | null = null;

if (appConfig.ai.provider === 'openai' && appConfig.ai.openaiApiKey) {
    openai = new OpenAI({ apiKey: appConfig.ai.openaiApiKey });
} else if (appConfig.ai.provider === 'gemini' && appConfig.ai.geminiApiKey) {
    gemini = new GoogleGenerativeAI(appConfig.ai.geminiApiKey);
}

interface CategorizationInput {
    userId: string;
    title: string;
    summary: string;
    embedding: number[];
    typeHint?: string;
}

interface CategorizationResult {
    tags: string[];
    categories: string[];
    keywords: string[];
    entities: string[];
    sentiment?: string;
    confidence: number;
    method: 'embedding' | 'llm' | 'manual';
    reasoning: string;
}

export async function categorizeContent(input: CategorizationInput): Promise<CategorizationResult> {
    const { userId, title, summary, embedding, typeHint } = input;

    // Step 1: Try vector similarity matching (fast & cheap)
    // We need to implement findSimilarByEmbedding in similarity.ts or here.
    // For now, let's assume we use LLM if confidence is low or no matches.
    // But the requirement says "Hybrid AI Strategy".

    // Let's implement a simple check here or call similarity service.
    // To avoid circular deps, maybe keep it here or in similarity.ts?
    // The user provided code put it here.

    const similarItems = await findSimilarItems(userId, embedding, 3);

    if (similarItems.length > 0 && similarItems[0].similarity > 0.85) {
        // High confidence - reuse existing categorization
        const topMatch = similarItems[0];

        // Get tags and categories for the similar item
        const matchedItem = await db.query.contentItems.findFirst({
            where: eq(contentItems.id, topMatch.id),
            with: {
                tags: { with: { tag: true } },
                categories: { with: { category: true } },
            },
        });

        if (matchedItem) {
            return {
                tags: matchedItem.tags.map((t: { tag: Tag }) => t.tag.name),
                categories: matchedItem.categories.map((c: { category: Category }) => c.category.name),
                keywords: matchedItem.aiKeywords || [],
                entities: matchedItem.aiEntities || [],
                sentiment: matchedItem.aiSentiment || undefined,
                confidence: topMatch.similarity,
                method: 'embedding',
                reasoning: `Highly similar to "${topMatch.title}" (${Math.round(topMatch.similarity * 100)}% match)`,
            };
        }
    }

    // Step 2: Low confidence or no matches - use LLM with context
    return await categorizeWithLLM(userId, title, summary, typeHint);
}

async function categorizeWithLLM(
    userId: string,
    title: string,
    summary: string,
    typeHint?: string
): Promise<CategorizationResult> {
    // If AI is not configured, use basic fallback
    if (!appConfig.ai.isConfigured) {
        return fallbackCategorization(title, summary, typeHint);
    }

    try {
        // Get user's past corrections to learn preferences
        const corrections = await db.query.userCorrections.findMany({
            where: eq(userCorrections.userId, userId),
            orderBy: [desc(userCorrections.createdAt)],
            limit: 10,
        });

        // Get existing categories and tags
        const existingCategories = await db.select({ name: categories.name }).from(categories).limit(50);
        const existingTags = await db.select({ name: tags.name }).from(tags).limit(50);

        const prompt = `Analyze and categorize this content intelligently.

Content:
Title: ${title}
Summary: ${summary}
Type Hint: ${typeHint || 'none'}

User's Existing Categories: ${existingCategories.map(c => c.name).join(', ') || 'none yet'}
User's Existing Tags: ${existingTags.map(t => t.name).join(', ') || 'none yet'}

${corrections.length > 0 ? `
User's Past Corrections (learn from these patterns):
${corrections.map((c: UserCorrection) =>
            `AI suggested: ${JSON.stringify(c.aiSuggested)} → User chose: ${JSON.stringify(c.userChose)}`
        ).join('\n')}
` : ''}

Instructions:
1. Assign 3-7 relevant tags (lowercase, hyphenated, reuse existing when appropriate)
2. Assign 1-3 categories (reuse existing or suggest new if clearly different)
3. Extract 5-10 keywords
4. Identify key entities (people, places, organizations, topics)
5. Determine sentiment if applicable (positive/negative/neutral)
6. Brief reasoning for your choices

Return ONLY valid JSON:
{
  "tags": ["tag-one", "tag-two", "tag-three"],
  "categories": ["category-one", "category-two"],
  "keywords": ["keyword1", "keyword2", "keyword3"],
  "entities": ["Entity One", "Entity Two"],
  "sentiment": "positive" | "negative" | "neutral" | null,
  "reasoning": "Brief explanation of categorization"
}`;

        let result: any;

        if (appConfig.ai.provider === 'openai' && openai) {
            const response = await openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert at content categorization. You learn from user feedback and adapt to their organizational preferences. Always return valid JSON.',
                    },
                    { role: 'user', content: prompt },
                ],
                response_format: { type: 'json_object' },
                temperature: 0.3,
            });
            result = JSON.parse(response.choices[0].message.content || '{}');

        } else if (appConfig.ai.provider === 'gemini' && gemini) {
            const model = gemini.getGenerativeModel({ model: 'gemini-2.5-flash-preview-05-20' });
            const resultGemini = await model.generateContent(prompt + "\n\nIMPORTANT: Return ONLY raw JSON without markdown formatting.");
            const responseText = resultGemini.response.text();

            // Clean up markdown code blocks if present
            const cleanJson = responseText.replace(/```json\n?|\n?```/g, '').trim();
            result = JSON.parse(cleanJson);
        } else {
            throw new Error('Selected AI provider is not initialized');
        }

        return {
            tags: result.tags || [],
            categories: result.categories || [],
            keywords: result.keywords || [],
            entities: result.entities || [],
            sentiment: result.sentiment,
            confidence: 0.7,
            method: 'llm',
            reasoning: result.reasoning || 'AI analysis',
        };
    } catch (error) {
        console.error('LLM categorization failed:', error);
        return fallbackCategorization(title, summary, typeHint);
    }
}

// Simple rule-based fallback when OpenAI is unavailable
function fallbackCategorization(
    title: string,
    summary: string,
    typeHint?: string
): CategorizationResult {
    const text = `${title} ${summary}`.toLowerCase();
    const tags: string[] = [];
    const categories: string[] = [];
    const keywords: string[] = [];

    // Extract basic keywords (simple word extraction)
    const words = text.match(/\b[a-z]{4,}\b/g) || [];
    const uniqueWords = [...new Set(words)].slice(0, 10);
    keywords.push(...uniqueWords);

    // Use type hint for categorization
    if (typeHint) {
        categories.push(typeHint);
        tags.push(typeHint);
    }

    // Basic keyword-based categorization
    if (text.includes('recipe') || text.includes('cooking') || text.includes('food')) {
        categories.push('recipes');
        tags.push('cooking', 'food');
    }
    if (text.includes('code') || text.includes('programming') || text.includes('developer')) {
        categories.push('development');
        tags.push('programming', 'tech');
    }
    if (text.includes('article') || text.includes('read') || text.includes('blog')) {
        categories.push('articles');
        tags.push('reading');
    }
    if (text.includes('video') || text.includes('watch') || text.includes('youtube')) {
        categories.push('videos');
        tags.push('video', 'watch-later');
    }

    return {
        tags: [...new Set(tags)],
        categories: [...new Set(categories.length > 0 ? categories : ['uncategorized'])],
        keywords,
        entities: [],
        sentiment: undefined,
        confidence: 0.3,
        method: 'manual',
        reasoning: 'Basic rule-based categorization (OpenAI not configured)',
    };
}
