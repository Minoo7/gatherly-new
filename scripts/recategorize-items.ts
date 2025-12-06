import { db } from '../src/lib/db';
import { contentItems, tags, categories, contentItemsTags, contentItemsCategories } from '../src/lib/db/schema';
import { eq, isNull } from 'drizzle-orm';
import { appConfig } from '../src/lib/config';
import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';

function slugify(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

async function connectTags(itemId: string, tagNames: string[]) {
    if (!tagNames.length) return;

    for (const tagName of tagNames) {
        const slug = slugify(tagName);

        const existingTag = await db.query.tags.findFirst({
            where: eq(tags.slug, slug),
        });

        let tagId: string;
        if (existingTag) {
            tagId = existingTag.id;
        } else {
            const [newTag] = await db.insert(tags).values({
                name: tagName,
                slug,
            }).returning();
            tagId = newTag.id;
            console.log(`  Created tag: ${tagName}`);
        }

        try {
            await db.insert(contentItemsTags).values({
                contentItemId: itemId,
                tagId,
            }).onConflictDoNothing();
        } catch (error) {
            // Ignore duplicate key errors
        }
    }
}

async function connectCategories(itemId: string, categoryNames: string[]) {
    if (!categoryNames.length) return;

    for (const categoryName of categoryNames) {
        const slug = slugify(categoryName);

        const existingCategory = await db.query.categories.findFirst({
            where: eq(categories.slug, slug),
        });

        let categoryId: string;
        if (existingCategory) {
            categoryId = existingCategory.id;
        } else {
            const [newCategory] = await db.insert(categories).values({
                name: categoryName,
                slug,
                path: [slug],
            }).returning();
            categoryId = newCategory.id;
            console.log(`  Created category: ${categoryName}`);
        }

        try {
            await db.insert(contentItemsCategories).values({
                contentItemId: itemId,
                categoryId,
            }).onConflictDoNothing();
        } catch (error) {
            // Ignore duplicate key errors
        }
    }
}

// Simple categorization using LLM or fallback
async function categorizeItem(title: string, summary: string, typeHint: string) {
    // Try LLM if configured
    if (appConfig.ai.isConfigured) {
        try {
            const prompt = `Analyze and categorize this content.

Content:
Title: ${title}
Summary: ${summary}
Type: ${typeHint}

Return ONLY valid JSON with:
- tags: 3-5 lowercase hyphenated tags
- categories: 1-2 categories

Example: {"tags": ["machine-learning", "tutorial", "ai"], "categories": ["education", "technology"]}`;

            let result: any;

            if (appConfig.ai.provider === 'openai' && appConfig.ai.openaiApiKey) {
                const openai = new OpenAI({ apiKey: appConfig.ai.openaiApiKey });
                const response = await openai.chat.completions.create({
                    model: 'gpt-4o-mini',
                    messages: [{ role: 'user', content: prompt }],
                    response_format: { type: 'json_object' },
                    temperature: 0.3,
                });
                result = JSON.parse(response.choices[0].message.content || '{}');
            } else if (appConfig.ai.provider === 'gemini' && appConfig.ai.geminiApiKey) {
                const gemini = new GoogleGenerativeAI(appConfig.ai.geminiApiKey);
                const model = gemini.getGenerativeModel({ model: 'gemini-2.0-flash' });
                const response = await model.generateContent(prompt + "\n\nReturn ONLY raw JSON.");
                const text = response.response.text().replace(/```json\n?|\n?```/g, '').trim();
                result = JSON.parse(text);
            }

            if (result) {
                return {
                    tags: result.tags || [],
                    categories: result.categories || [],
                    method: 'llm',
                };
            }
        } catch (error) {
            console.log(`  LLM error, using fallback: ${error}`);
        }
    }

    // Fallback: basic keyword matching
    const text = `${title} ${summary}`.toLowerCase();
    const tagsList: string[] = [];
    const categoriesList: string[] = [];

    if (typeHint) {
        categoriesList.push(typeHint);
    }

    if (text.includes('video') || text.includes('youtube')) {
        categoriesList.push('videos');
        tagsList.push('video', 'watch-later');
    }
    if (text.includes('code') || text.includes('programming') || text.includes('tutorial')) {
        categoriesList.push('development');
        tagsList.push('programming', 'learning');
    }
    if (text.includes('machine learning') || text.includes('ai') || text.includes('neural')) {
        categoriesList.push('ai-ml');
        tagsList.push('machine-learning', 'ai');
    }
    if (text.includes('react') || text.includes('javascript') || text.includes('web')) {
        tagsList.push('web-development');
    }
    if (text.includes('music') || text.includes('song')) {
        categoriesList.push('music');
        tagsList.push('music');
    }

    if (categoriesList.length === 0) {
        categoriesList.push('uncategorized');
    }

    return {
        tags: [...new Set(tagsList)],
        categories: [...new Set(categoriesList)],
        method: 'fallback',
    };
}

async function recategorizeItems() {
    console.log('Fetching items without categories...\n');

    // Get all content items
    const allItems = await db.query.contentItems.findMany({
        with: {
            categories: true,
        },
    });

    // Filter to items without categories
    const itemsWithoutCategories = allItems.filter(item => item.categories.length === 0);

    console.log(`Found ${itemsWithoutCategories.length} items without categories\n`);

    for (const item of itemsWithoutCategories) {
        console.log(`Processing: ${item.title}`);

        try {
            const categorization = await categorizeItem(item.title, item.summary || '', item.type);

            console.log(`  Method: ${categorization.method}`);
            console.log(`  Categories: ${categorization.categories.join(', ')}`);
            console.log(`  Tags: ${categorization.tags.join(', ')}`);

            await connectTags(item.id, categorization.tags);
            await connectCategories(item.id, categorization.categories);

            console.log(`  Done!\n`);
        } catch (error) {
            console.error(`  Error: ${error}\n`);
        }
    }

    console.log('Recategorization complete!');

    // Show summary using Drizzle query builder
    const allCategories = await db.query.categories.findMany();
    const allTags = await db.query.tags.findMany();
    const allLinks = await db.query.contentItemsCategories.findMany();

    console.log(`\nSummary:`);
    console.log(`  Categories: ${allCategories.length}`);
    console.log(`  Tags: ${allTags.length}`);
    console.log(`  Item-Category links: ${allLinks.length}`);
}

recategorizeItems()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error('Failed:', err);
        process.exit(1);
    });
