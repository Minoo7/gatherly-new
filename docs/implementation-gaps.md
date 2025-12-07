# Gatherly: Implementation Gaps & Future Work

This document catalogs all partially implemented and missing features in the Gatherly codebase. Each section includes:
- **Current State**: What exists today
- **File Locations**: Where to find existing code
- **Goal**: What the feature should accomplish
- **Integration Notes**: How to make it fit with the existing architecture

> [!IMPORTANT]
> The codebase has a working foundation. Many database tables, types, and skeleton functions already exist. Future implementations should build on these rather than starting from scratch.

---

## 🔴 Critical: Authentication (Completely Mocked)

### Current State
Authentication is **completely mocked**. Every request returns a hardcoded user ID.

### File Locations
- **Mock implementation**: [auth.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/auth.ts)
- **User schema**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L4-L12) (`users` table)
- **Config for auth secrets**: [config.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/config.ts#L58-L68)

### Current Mock Code
```typescript
// src/lib/auth.ts
export async function getUserId(req?: NextRequest): Promise<string | null> {
    // TODO: Implement actual authentication (NextAuth.js)
    return "00000000-0000-0000-0000-000000000000";
}
```

### Goal
Implement proper authentication using NextAuth.js with:
1. Email/password login
2. Session management
3. Protected routes
4. User registration

### Integration Notes
- The `users` table already exists with `id`, `email`, `name`, `passwordHash`, `createdAt`, `updatedAt`
- All content items already have a `userId` foreign key - this architecture is ready for multi-user
- `NEXTAUTH_SECRET` is already expected by the config system (see `config.ts`)
- Every API route already calls `getUserId(req)` - you just need to make it return the real user

### Recommended Approach
1. Install `next-auth` and `@auth/drizzle-adapter`
2. Create `/app/api/auth/[...nextauth]/route.ts`
3. Update `getUserId()` to extract user from session
4. Create `/app/(auth)/login/page.tsx` and `/app/(auth)/register/page.tsx`

---

## 🟡 Partial: Import Tools

### Current State
Import tools have been **designed and documented** but only skeleton scripts exist.

### File Locations
- **Import spec & docs**: [import-tools/README.md](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/import-tools/README.md)
- **Import API endpoint**: [api/import/route.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/app/api/import/route.ts) ✅ Working
- **YouTube folder**: `/import-tools/youtube/` (has README, no full implementation)
- **Reddit folder**: `/import-tools/reddit/` (has README, no full implementation)
- **Readwise folder**: `/import-tools/readwise/` (has README, no full implementation)

### Standardized JSON Format (Already Defined)
```json
{
  "version": "1.0",
  "source": "youtube" | "reddit" | "readwise",
  "exportedAt": "2024-01-15T10:30:00Z",
  "items": [
    {
      "sourceId": "unique_platform_id",
      "url": "https://...",
      "title": "Item Title",
      "content": "Description or text",
      "type": "video" | "link" | "image" | "text",
      "timestamp": "2024-01-15T10:00:00Z",
      "thumbnailUrl": "https://...",
      "metadata": { ... }
    }
  ]
}
```

### Goal
Create Python CLI tools that:
1. Authenticate with external platforms (OAuth)
2. Export saved/watch later content
3. Output standardized JSON that the existing `/api/import` endpoint accepts

### Integration Notes
- The `/api/import` endpoint is **already complete** - it accepts the JSON format above
- Items are deduplicated by `platformSource` + `platformId`
- The schema has `platformId`, `platformSource`, and `lastSynced` fields ready
- Import currently skips AI processing to avoid timeouts - you may want to trigger background processing after import

### Priority Order
1. **YouTube** (easiest - good OAuth, `google-api-python-client`)
2. **Reddit** (moderate - `praw` library)
3. **Readwise** (very easy - simple API token)
4. Twitter/Instagram/TikTok - hard, may need scraping

---

## 🟡 Partial: Image Processing

### Current State
Image upload UI exists but processing is a **stub returning placeholder**.

### File Locations
- **Stub implementation**: [processor.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/content/processor.ts#L27-L36)
- **Upload UI**: [AddContentForm.tsx](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/components/AddContentForm.tsx#L81-L108)
- **Vercel Blob config**: [config.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/config.ts#L118-L126)

### Current Stub Code
```typescript
// src/lib/content/processor.ts
async function processImage(fileOrUrl: File | string) {
    // TODO: Implement image analysis (OCR, object detection, etc.)
    return {
        title: 'Uploaded Image',
        summary: 'Image content',
        rawContent: '',
    };
}
```

### Goal
1. Upload images to Vercel Blob storage
2. Extract text via OCR (Google Vision or Tesseract)
3. Generate description via AI vision model
4. Store blob URL in `thumbnailUrl` field

### Integration Notes
- Vercel Blob is already configured (`@vercel/blob` installed, `BLOB_READ_WRITE_TOKEN` expected)
- The `thumbnailUrl` field on `contentItems` can store the blob URL
- Consider using Gemini's vision capabilities (`gemini-pro-vision`) for description generation
- The AI provider is already abstracted in `config.ts` - add vision model selection there

---

## 🟡 Partial: Audio Processing  

### Current State
Audio upload UI exists but processing is a **stub returning placeholder**.

### File Locations
- **Stub implementation**: [processor.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/content/processor.ts#L38-L47)
- **Upload UI**: [AddContentForm.tsx](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/components/AddContentForm.tsx#L87-L107)

### Current Stub Code
```typescript
// src/lib/content/processor.ts
async function processAudio(fileOrUrl: File | string) {
    // TODO: Implement audio transcription
    return {
        title: 'Uploaded Audio',
        summary: 'Audio content',
        rawContent: '',
    };
}
```

### Goal
1. Upload audio to Vercel Blob
2. Transcribe using Whisper API (OpenAI) or Google Speech-to-Text
3. Store transcript in `rawContent`
4. Summarize transcript using existing AI categorizer

### Integration Notes
- Follow the same pattern as `categorizeContent` for AI provider abstraction
- OpenAI's Whisper API: `openai.audio.transcriptions.create()`
- Store the blob URL in metadata for playback
- The embedding and categorization pipeline will work automatically once `rawContent` is populated

---

## 🟡 Partial: Web Scraping

### Current State
Basic scraping works but is **very limited** - no JS rendering, minimal article extraction.

### File Locations
- **Current scraper**: [scrapers/web.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/content/scrapers/web.ts)
- **YouTube scraper**: [scrapers/youtube.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/content/scrapers/youtube.ts)

### Current Limitations
```typescript
// Current approach - very basic
const paragraphs = Array.from(doc.querySelectorAll('p')).map(p => p.textContent).join('\n\n');
```

### Goal
1. Use a proper article extraction library (Readability, Mercury, or Firecrawl)
2. Handle JavaScript-rendered content (consider Playwright for SPA sites)
3. Extract structured data (authors, dates, reading time)

### Integration Notes
- Consider using Firecrawl (`@mendable/firecrawl-js`) for high-quality extraction
- The `metadata` JSONB field can store extracted author, publish date, etc.
- YouTube scraper uses oEmbed - upgrade to YouTube Data API for transcripts
- Keep the fallback to basic scraping for when services fail

---

## 🟡 Partial: Vector Similarity Search

### Current State
**Embeddings are generated and stored** but semantic search is **not exposed**.

### File Locations
- **Embedding generation**: [ai/embeddings.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/ai/embeddings.ts)
- **HNSW index**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L72) (index exists!)
- **Current search**: [search/postgres-search.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/search/postgres-search.ts) (FTS only)
- **Search API**: `/api/search/route.ts`

### What Exists
```typescript
// Schema has vector column and index
embedding: vector('embedding', { dimensions: 1536 }),
// ...
embeddingIdx: index('content_items_embedding_idx')
  .using('hnsw', table.embedding.op('vector_cosine_ops')),
```

### Goal
Add semantic search endpoint that:
1. Takes a query string
2. Generates embedding for query
3. Finds similar content using pgvector `<=>` cosine distance operator
4. Optionally combines with FTS for hybrid search

### Integration Notes
```sql
-- Example query to add to postgres-search.ts
SELECT id, title, 1 - (embedding <=> $queryEmbedding) AS similarity
FROM content_items
WHERE user_id = $userId AND embedding IS NOT NULL
ORDER BY embedding <=> $queryEmbedding
LIMIT 20;
```
- Add a `/api/search/semantic` endpoint or a `?mode=semantic` param
- Consider hybrid search: combine FTS rank with vector similarity
- The `ai/similarity.ts` file already has helpers for this

---

## 🔴 Not Implemented: Related Content Discovery

### Current State
Database table exists but is **completely unused**.

### File Locations
- **Schema**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L121-L133) (`contentRelationships` table)
- **Similarity helpers**: [ai/similarity.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/ai/similarity.ts)

### Schema Ready
```typescript
export const contentRelationships = pgTable('content_relationships', {
    itemAId: uuid('item_a_id').references(() => contentItems.id),
    itemBId: uuid('item_b_id').references(() => contentItems.id),
    relationshipType: text('relationship_type'), // 'similar' | 'related' | 'prerequisite'
    similarityScore: real('similarity_score'),
});
```

### Goal
1. When content is added, find similar existing items via embedding similarity
2. Store relationships in `contentRelationships` table
3. Display "Related Items" section on content detail view

### Integration Notes
- Run similarity check in `processContentAsync()` after embedding is generated
- Use cosine similarity threshold (e.g., > 0.8) to create relationships
- The similarity calculation is already in `ai/similarity.ts`

---

## 🔴 Not Implemented: User Corrections Learning Loop

### Current State
Database table exists but **nothing writes to it**.

### File Locations
- **Schema**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L151-L163) (`userCorrections` table)
- **Categorizer**: [ai/categorizer.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/ai/categorizer.ts)

### Schema Ready
```typescript
export const userCorrections = pgTable('user_corrections', {
    contentItemId: uuid('content_item_id'),
    userId: uuid('user_id'),
    aiSuggested: jsonb('ai_suggested'), // {tags: [], categories: []}
    userChose: jsonb('user_chose'),     // {tags: [], categories: []}
    feedback: text('feedback'),
});
```

### Goal
1. When user modifies AI-suggested tags/categories, log the correction
2. Use corrections to improve future suggestions (few-shot examples or fine-tuning)
3. Show learning metrics in settings

### Integration Notes
- In `EditContentDialog.tsx`, detect when user changes AI-assigned tags
- Store original AI suggestions vs final user selection
- Feed corrections back into LLM prompt as examples in `categorizeWithLLM()`

---

## 🔴 Not Implemented: Edit History

### Current State
Database table exists but **edits are not tracked**.

### File Locations
- **Schema**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L165-L176) (`editHistory` table)
- **Edit endpoint**: [api/content/[id]/route.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/app/api/content/[id]/route.ts)

### Goal
1. Log changes when updating content items
2. Show history in item detail view
3. Allow reverting to previous versions

### Integration Notes
- In the PATCH handler, compare old vs new values before update
- Insert into `editHistory` table with field name, old value, new value
- Add UI in `EditContentDialog.tsx` to show history

---

## 🔴 Not Implemented: Data Export

### Current State
UI button exists but is **disabled with "Coming Soon"**.

### File Locations
- **Settings UI**: [settings/page.tsx](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/app/(dashboard)/settings/page.tsx#L90-L101)

### Current UI
```tsx
<Button variant="outline" disabled>
    Export (Coming Soon)
</Button>
```

### Goal
1. Export all user content as JSON
2. Include all relations (tags, categories)
3. Downloadable file

### Integration Notes
- Create `/api/export` endpoint
- Query all content with relations for user
- Return as downloadable JSON (set `Content-Disposition` header)
- Consider background processing for large exports

---

## 🔴 Not Implemented: Background Job Queue

### Current State
Uses **fire-and-forget** with `catch()` - not production ready.

### File Locations
- **Current approach**: [api/content/route.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/app/api/content/route.ts#L45-L49)

### Current Code
```typescript
// Start background processing (fire-and-forget)
// Note: In production, you'd use a proper queue (Upstash, Bull, etc.)
processContentAsync(item.id, input).catch(err => {
    console.error('Background processing failed:', err);
});
```

### Goal
Use a proper job queue for:
1. Content processing (scraping, embedding, categorization)
2. Import processing (bulk items)
3. Similarity calculations

### Recommended Options
- **Upstash QStash** - Serverless, works with Vercel
- **Trigger.dev** - Good DX, Vercel compatible
- **Inngest** - Event-driven, easy to add

### Integration Notes
- Replace `processContentAsync()` call with queue job submission
- Add webhook handlers for job completion
- Update processing status from job handler

---

## 🔴 Not Implemented: Bookmarklet

### Current State
Referenced in schema (`source: 'bookmarklet'`) but **no code exists**.

### File Locations
- **Schema reference**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L21) (mentions 'bookmarklet' as source)

### Goal
Create a browser bookmarklet that:
1. Captures current page URL
2. Opens a popup to add to Gatherly
3. Sends to `/api/content` endpoint

### Integration Notes
- Bookmarklet needs CORS handling
- Consider a popup window that loads a route like `/bookmarklet?url=...`
- The same `POST /api/content` endpoint will work
- Set `source: 'bookmarklet'` to track origin

---

## 🔴 Not Implemented: YouTube Transcripts

### Current State
Comment acknowledges limitation - **only uses oEmbed**.

### File Locations
- **YouTube scraper**: [scrapers/youtube.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/content/scrapers/youtube.ts#L37)

### Current Limitation
```typescript
rawContent: url, // We can't get transcript without API/scraping
```

### Goal
1. Extract YouTube auto-generated captions
2. Store as `rawContent` for embedding/search
3. Summarize transcript for `summary`

### Options
1. **YouTube Data API** - Requires API key, official but limited
2. **youtube-transcript** npm package - Uses undocumented API
3. **Supadata/Youtubetranscript.com** - Third-party services

### Integration Notes
- Transcript dramatically improves search relevance
- Update `extractYouTubeData()` to attempt transcript fetch
- Fall back gracefully if transcript unavailable

---

## 🟡 Partial: User Preferences

### Current State
Settings page shows **"User preferences coming soon..."**

### File Locations
- **Settings page**: [settings/page.tsx](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/app/(dashboard)/settings/page.tsx#L75-L81)
- **Preferences table**: [schema.ts](file:///Users/minoo/projects/coding/personal/gatherly2/gatherly/src/lib/db/schema.ts#L189-L199)

### Schema Ready
```typescript
export const userPreferences = pgTable('user_preferences', {
    userId: uuid('user_id'),
    key: text('key'),
    value: jsonb('value'),
});
```

### Goal
Store user settings like:
- Default content type
- AI provider preference
- Theme preference
- Ranking UI preferences

### Integration Notes
- Create CRUD API for preferences
- Store key-value pairs with validation
- Load preferences on app init into React context

---

## Summary Table

| Feature | Priority | Effort | Where to Start |
|---------|----------|--------|----------------|
| Authentication | 🔴 Critical | Medium | `src/lib/auth.ts` |
| Vector Search | 🟡 High | Low | `src/lib/search/postgres-search.ts` |
| YouTube Transcripts | 🟡 High | Low | `src/lib/content/scrapers/youtube.ts` |
| Image Processing | 🟡 Medium | Medium | `src/lib/content/processor.ts` |
| Audio Processing | 🟡 Medium | Medium | `src/lib/content/processor.ts` |
| Import Tools | 🟡 Medium | Medium | `/import-tools/` |
| Related Content | 🟡 Medium | Low | `src/lib/ai/similarity.ts` |
| Data Export | 🟢 Low | Low | New `/api/export` |
| Edit History | 🟢 Low | Low | `api/content/[id]/route.ts` |
| Bookmarklet | 🟢 Low | Low | New static JS |
| Job Queue | 🟢 Low | Medium | Replace fire-and-forget in route.ts |
| User Preferences | 🟢 Low | Low | `settings/page.tsx` |
| User Corrections | 🟢 Low | Medium | `EditContentDialog.tsx` |
