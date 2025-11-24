import { db } from '@/lib/db';
import { contentItems } from '@/lib/db/schema';
import { generateEmbedding } from '@/lib/ai/embeddings';
import { categorizeContent } from '@/lib/ai/categorizer';
import { findSimilarItems, linkRelatedItems } from '@/lib/ai/similarity';
import { put } from '@vercel/blob';
import { ContentType } from './detector';
import { scrapeWebPage } from './scrapers/web';
import { extractYouTubeData } from './scrapers/youtube';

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

// Helper function to connect tags (placeholder)
async function connectTags(itemId: string, tags: string[]) {
    // Implementation needed
}

// Helper function to connect categories (placeholder)
async function connectCategories(itemId: string, categories: string[]) {
    // Implementation needed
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
            // Text-based content
            processedData = {
                title: content?.substring(0, 100) || 'Untitled',
                summary: content || '',
                rawContent: content || '',
                url: null,
                thumbnailUrl: null,
                metadata: {},
            };
    }

    // Merge provided metadata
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
