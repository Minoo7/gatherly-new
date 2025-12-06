import { db } from '@/lib/db';
import { contentItems, tags, categories, contentItemsTags, contentItemsCategories } from '@/lib/db/schema';
import { generateEmbedding } from '@/lib/ai/embeddings';
import { categorizeContent } from '@/lib/ai/categorizer';
import { findSimilarItems, linkRelatedItems } from '@/lib/ai/similarity';
import { put } from '@vercel/blob';
import { ContentType } from './detector';
import { scrapeWebPage } from './scrapers/web';
import { extractYouTubeData } from './scrapers/youtube';
import { eq } from 'drizzle-orm';

// Processing status types
export type ProcessingStatus = 'pending' | 'scraping' | 'embedding' | 'categorizing' | 'complete' | 'error';

// Helper to update processing status
async function updateStatus(itemId: string, status: ProcessingStatus, error?: string) {
    await db
        .update(contentItems)
        .set({
            processingStatus: status,
            processingError: error || null,
            updatedAt: new Date(),
        })
        .where(eq(contentItems.id, itemId));
}

async function processImage(fileOrUrl: File | string) {
    return {
        title: 'Image',
        summary: 'Image description',
        rawContent: '',
        url: typeof fileOrUrl === 'string' ? fileOrUrl : null,
        thumbnailUrl: null,
        metadata: {},
    };
}

async function processAudio(fileOrUrl: File | string) {
    return {
        title: 'Audio',
        summary: 'Audio transcription',
        rawContent: '',
        url: typeof fileOrUrl === 'string' ? fileOrUrl : null,
        thumbnailUrl: null,
        metadata: {},
    };
}

// Helper function to create slug from name
function slugify(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

// Helper function to connect tags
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

// Helper function to connect categories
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


interface ProcessContentInput {
    userId: string;
    content: string | null;
    file: File | null;
    contentType: ContentType;
    typeHint?: string;
    source: string;
    platformId?: string;
    platformSource?: string;
    metadata?: Record<string, any>;
}

interface ProcessedContent {
    title: string;
    summary: string;
    rawContent: string;
    url: string | null;
    thumbnailUrl: string | null;
    metadata: Record<string, any>;
}

/**
 * Create a pending content item immediately (for quick UI response)
 * Returns the item ID so processing can happen in background
 */
export async function createPendingContent(input: ProcessContentInput) {
    const { userId, content, contentType, typeHint, source, platformId, platformSource, metadata } = input;

    // Create placeholder title/summary
    let title = 'Processing...';
    let summary = '';
    let url: string | null = null;

    // Try to extract basic info from content
    if (content) {
        // Check if it's a URL
        try {
            const urlObj = new URL(content);
            url = content;
            title = urlObj.hostname;
            summary = 'Loading content...';
        } catch {
            // Not a URL, use content as title
            title = content.substring(0, 100);
            summary = content.length > 100 ? content.substring(0, 200) + '...' : content;
        }
    }

    // Create item with pending status
    const [item] = await db.insert(contentItems).values({
        userId,
        type: contentType,
        source,
        title,
        summary,
        url,
        processingStatus: 'pending',
        metadata: metadata || {},
        platformId,
        platformSource,
    }).returning();

    return item;
}

/**
 * Process content in background with status updates
 * Call this after createPendingContent for async processing
 */
export async function processContentAsync(
    itemId: string,
    input: ProcessContentInput
): Promise<void> {
    const { userId, content, file, contentType, typeHint, metadata } = input;

    try {
        // Step 1: Scrape/extract content
        await updateStatus(itemId, 'scraping');

        let processedData: ProcessedContent;

        switch (contentType) {
            case 'video':
                if (!content) throw new Error('Video URL required');
                processedData = await extractYouTubeData(content);
                break;

            case 'link':
                if (!content) throw new Error('Link URL required');
                processedData = await scrapeWebPage(content);
                break;

            case 'image':
                processedData = await processImage(file || content!);
                break;

            case 'audio':
                processedData = await processAudio(file || content!);
                break;

            default:
                processedData = {
                    title: content?.substring(0, 100) || 'Untitled',
                    summary: content || '',
                    rawContent: content || '',
                    url: null,
                    thumbnailUrl: null,
                    metadata: {},
                };
        }

        if (metadata) {
            processedData.metadata = { ...processedData.metadata, ...metadata };
        }

        // Update item with scraped content
        await db
            .update(contentItems)
            .set({
                title: processedData.title,
                summary: processedData.summary,
                rawContent: processedData.rawContent,
                url: processedData.url,
                thumbnailUrl: processedData.thumbnailUrl,
                metadata: processedData.metadata,
                processingStatus: 'embedding',
            })
            .where(eq(contentItems.id, itemId));

        // Step 2: Generate embedding
        await updateStatus(itemId, 'embedding');
        const embeddingText = `${processedData.title}\n\n${processedData.summary}`;
        const embedding = await generateEmbedding(embeddingText);

        await db
            .update(contentItems)
            .set({ embedding })
            .where(eq(contentItems.id, itemId));

        // Step 3: Categorize
        await updateStatus(itemId, 'categorizing');
        const categorization = await categorizeContent({
            userId,
            title: processedData.title,
            summary: processedData.summary,
            embedding,
            typeHint,
        });

        // Upload files to storage if needed
        let storedThumbnailUrl = processedData.thumbnailUrl;
        if (file && file.type.startsWith('image/')) {
            const blob = await put(`images/${userId}/${Date.now()}-${file.name}`, file, {
                access: 'public',
                token: process.env.BLOB_READ_WRITE_TOKEN,
            });
            storedThumbnailUrl = blob.url;
        }

        // Update with categorization results
        await db
            .update(contentItems)
            .set({
                thumbnailUrl: storedThumbnailUrl,
                aiKeywords: categorization.keywords,
                aiEntities: categorization.entities,
                aiSentiment: categorization.sentiment,
                aiConfidence: categorization.confidence,
                categorizationMethod: categorization.method,
            })
            .where(eq(contentItems.id, itemId));

        // Connect tags and categories
        if (categorization.tags.length > 0) {
            await connectTags(itemId, categorization.tags);
        }

        if (categorization.categories.length > 0) {
            await connectCategories(itemId, categorization.categories);
        }

        // Find and link similar items
        const similarItems = await findSimilarItems(userId, embedding, 5);
        if (similarItems.length > 0) {
            await linkRelatedItems(itemId, similarItems);
        }

        // Mark as complete
        await updateStatus(itemId, 'complete');

    } catch (error) {
        console.error(`Error processing content ${itemId}:`, error);
        await updateStatus(
            itemId,
            'error',
            error instanceof Error ? error.message : 'Unknown error occurred'
        );
    }
}

/**
 * Original synchronous processor (kept for backward compatibility)
 */
export async function processContent(input: ProcessContentInput) {
    const { userId, content, file, contentType, typeHint, source, platformId, platformSource, metadata } = input;

    let processedData: ProcessedContent;

    // Step 1: Extract/scrape content based on type
    switch (contentType) {
        case 'video':
            if (!content) throw new Error('Video URL required');
            processedData = await extractYouTubeData(content);
            break;

        case 'link':
            if (!content) throw new Error('Link URL required');
            processedData = await scrapeWebPage(content);
            break;

        case 'image':
            processedData = await processImage(file || content!);
            break;

        case 'audio':
            processedData = await processAudio(file || content!);
            break;

        default:
            processedData = {
                title: content?.substring(0, 100) || 'Untitled',
                summary: content || '',
                rawContent: content || '',
                url: null,
                thumbnailUrl: null,
                metadata: {},
            };
    }

    if (metadata) {
        processedData.metadata = { ...processedData.metadata, ...metadata };
    }

    // Step 2: Generate embedding
    const embeddingText = `${processedData.title}\n\n${processedData.summary}`;
    const embedding = await generateEmbedding(embeddingText);

    // Step 3: Hybrid AI Categorization
    const categorization = await categorizeContent({
        userId,
        title: processedData.title,
        summary: processedData.summary,
        embedding,
        typeHint,
    });

    // Step 4: Upload files to storage if needed
    let storedThumbnailUrl = processedData.thumbnailUrl;
    if (file && file.type.startsWith('image/')) {
        const blob = await put(`images/${userId}/${Date.now()}-${file.name}`, file, {
            access: 'public',
            token: process.env.BLOB_READ_WRITE_TOKEN,
        });
        storedThumbnailUrl = blob.url;
    }

    // Step 5: Save to database
    const [item] = await db.insert(contentItems).values({
        userId,
        type: contentType,
        source,
        title: processedData.title,
        summary: processedData.summary,
        rawContent: processedData.rawContent,
        url: processedData.url,
        thumbnailUrl: storedThumbnailUrl,
        embedding,
        aiKeywords: categorization.keywords,
        aiEntities: categorization.entities,
        aiSentiment: categorization.sentiment,
        aiConfidence: categorization.confidence,
        categorizationMethod: categorization.method,
        metadata: processedData.metadata,
        platformId,
        platformSource,
        processingStatus: 'complete',
    }).returning();

    // Step 6: Connect tags and categories
    if (categorization.tags.length > 0) {
        await connectTags(item.id, categorization.tags);
    }

    if (categorization.categories.length > 0) {
        await connectCategories(item.id, categorization.categories);
    }

    // Step 7: Find and link similar items
    const similarItems = await findSimilarItems(userId, embedding, 5);
    if (similarItems.length > 0) {
        await linkRelatedItems(item.id, similarItems);
    }

    return item;
}
