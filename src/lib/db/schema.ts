import { pgTable, text, integer, real, boolean, timestamp, jsonb, vector, uuid, index, unique, AnyPgColumn } from 'drizzle-orm/pg-core';
import { relations, type InferSelectModel, type InferInsertModel } from 'drizzle-orm';

// ============= USER =============
export const users = pgTable('users', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').unique().notNull(),
    name: text('name'),
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============= CONTENT ITEMS =============
export const contentItems = pgTable('content_items', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),

    // Content basics
    type: text('type').notNull(), // 'link' | 'video' | 'image' | 'audio' | 'text' | 'task' | 'idea' | 'recipe' | 'article'
    source: text('source').notNull(), // 'manual' | 'bookmarklet' | 'import' | 'youtube' | 'reddit' | etc.
    title: text('title').notNull(),
    summary: text('summary').notNull(),

    // Processing status for background jobs
    processingStatus: text('processing_status').default('complete').notNull(), // 'pending' | 'scraping' | 'embedding' | 'categorizing' | 'complete' | 'error'
    processingError: text('processing_error'),
    rawContent: text('raw_content'),
    url: text('url'),
    thumbnailUrl: text('thumbnail_url'),

    // AI Analysis
    embedding: vector('embedding', { dimensions: 1536 }), // OpenAI text-embedding-3-small
    aiKeywords: text('ai_keywords').array(),
    aiEntities: text('ai_entities').array(),
    aiSentiment: text('ai_sentiment'),
    aiConfidence: real('ai_confidence').default(0.5),
    categorizationMethod: text('categorization_method'), // 'embedding' | 'llm' | 'manual'

    // Ranking (Swiss Tournament + ELO)
    eloRating: real('elo_rating').default(1500).notNull(),
    comparisons: integer('comparisons').default(0).notNull(),
    tournamentRound: integer('tournament_round').default(0),
    lastCompared: timestamp('last_compared'),

    // Consumption tracking
    consumed: boolean('consumed').default(false).notNull(),
    consumedAt: timestamp('consumed_at'),
    inTopTier: boolean('in_top_tier').default(false).notNull(), // Cached flag
    topTierSince: timestamp('top_tier_since'),

    // Archived (removed from ranking, visible in Recently Deleted)
    archived: boolean('archived').default(false).notNull(),
    archivedAt: timestamp('archived_at'),

    // Metadata
    metadata: jsonb('metadata').default({}).notNull(),

    // Platform sync (if imported from external source)
    platformId: text('platform_id'), // e.g., YouTube video ID
    platformSource: text('platform_source'), // e.g., 'youtube'
    lastSynced: timestamp('last_synced'),

    // Timestamps
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
    userIdIdx: index('content_items_user_id_idx').on(table.userId),
    eloRatingIdx: index('content_items_elo_rating_idx').on(table.eloRating),
    consumedIdx: index('content_items_consumed_idx').on(table.consumed),
    platformIdx: index('content_items_platform_idx').on(table.platformSource, table.platformId),
    embeddingIdx: index('content_items_embedding_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
    searchIdx: index('content_items_search_idx').using('gin', table.title, table.summary),
    archivedIdx: index('content_items_archived_idx').on(table.userId, table.archived, table.archivedAt),
}));

// ============= TAGS =============
export const tags = pgTable('tags', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').unique().notNull(),
    slug: text('slug').unique().notNull(),
    description: text('description'),
    embedding: vector('embedding', { dimensions: 1536 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
    nameIdx: index('tags_name_idx').on(table.name),
}));

// ============= CATEGORIES =============
export const categories = pgTable('categories', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug').unique().notNull(),
    description: text('description'),
    parentId: uuid('parent_id').references((): AnyPgColumn => categories.id, { onDelete: 'cascade' }),
    path: text('path').array().notNull(), // e.g., ['recipes', 'asian', 'japanese']
    embedding: vector('embedding', { dimensions: 1536 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
    slugIdx: index('categories_slug_idx').on(table.slug),
    parentIdx: index('categories_parent_idx').on(table.parentId),
}));

// ============= MANY-TO-MANY RELATIONS =============
export const contentItemsTags = pgTable('content_items_tags', {
    contentItemId: uuid('content_item_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    tagId: uuid('tag_id').references(() => tags.id, { onDelete: 'cascade' }).notNull(),
}, (table) => ({
    contentItemIdx: index('content_items_tags_content_idx').on(table.contentItemId),
    tagIdx: index('content_items_tags_tag_idx').on(table.tagId),
}));

export const contentItemsCategories = pgTable('content_items_categories', {
    contentItemId: uuid('content_item_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }).notNull(),
}, (table) => ({
    contentItemIdx: index('content_items_categories_content_idx').on(table.contentItemId),
    categoryIdx: index('content_items_categories_category_idx').on(table.categoryId),
}));

// ============= CONTENT RELATIONSHIPS =============
export const contentRelationships = pgTable('content_relationships', {
    id: uuid('id').primaryKey().defaultRandom(),
    itemAId: uuid('item_a_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    itemBId: uuid('item_b_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    relationshipType: text('relationship_type').notNull(), // 'similar' | 'related' | 'prerequisite'
    similarityScore: real('similarity_score').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
    itemAIdx: index('content_relationships_item_a_idx').on(table.itemAId),
    itemBIdx: index('content_relationships_item_b_idx').on(table.itemBId),
    uniquePair: unique('content_relationships_unique_pair').on(table.itemAId, table.itemBId),
}));

// ============= RANKING COMPARISONS =============
export const rankingComparisons = pgTable('ranking_comparisons', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    winnerId: uuid('winner_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    loserId: uuid('loser_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    roundNumber: integer('round_number'),
    context: text('context').notNull(), // 'swiss-tournament' | 'top-20-refinement' | 'manual'
    category: text('category'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
    userIdIdx: index('ranking_comparisons_user_id_idx').on(table.userId),
    winnerIdx: index('ranking_comparisons_winner_idx').on(table.winnerId),
    loserIdx: index('ranking_comparisons_loser_idx').on(table.loserId),
}));

// ============= USER CORRECTIONS (AI LEARNING) =============
export const userCorrections = pgTable('user_corrections', {
    id: uuid('id').primaryKey().defaultRandom(),
    contentItemId: uuid('content_item_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    aiSuggested: jsonb('ai_suggested').notNull(), // {tags: [], categories: []}
    userChose: jsonb('user_chose').notNull(), // {tags: [], categories: []}
    feedback: text('feedback'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
    contentItemIdx: index('user_corrections_content_item_idx').on(table.contentItemId),
    userIdx: index('user_corrections_user_idx').on(table.userId),
}));

// ============= EDIT HISTORY =============
export const editHistory = pgTable('edit_history', {
    id: uuid('id').primaryKey().defaultRandom(),
    contentItemId: uuid('content_item_id').references(() => contentItems.id, { onDelete: 'cascade' }).notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    field: text('field').notNull(),
    oldValue: jsonb('old_value'),
    newValue: jsonb('new_value'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
    contentItemIdx: index('edit_history_content_item_idx').on(table.contentItemId),
}));

// ============= DELETED ITEMS (TRASH) =============
export const deletedItems = pgTable('deleted_items', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    originalData: jsonb('original_data').notNull(),
    deletedAt: timestamp('deleted_at').defaultNow().notNull(),
}, (table) => ({
    userIdIdx: index('deleted_items_user_id_idx').on(table.userId),
    deletedAtIdx: index('deleted_items_deleted_at_idx').on(table.deletedAt),
}));

// ============= USER PREFERENCES =============
export const userPreferences = pgTable('user_preferences', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    key: text('key').notNull(),
    value: jsonb('value').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
    userKeyIdx: index('user_preferences_user_key_idx').on(table.userId, table.key),
}));

// ============= RELATIONS (for Drizzle queries) =============
export const usersRelations = relations(users, ({ many }) => ({
    contentItems: many(contentItems),
    comparisons: many(rankingComparisons),
    corrections: many(userCorrections),
    preferences: many(userPreferences),
}));

export const contentItemsRelations = relations(contentItems, ({ one, many }) => ({
    user: one(users, { fields: [contentItems.userId], references: [users.id] }),
    tags: many(contentItemsTags),
    categories: many(contentItemsCategories),
    comparisonsWon: many(rankingComparisons, { relationName: 'winner' }),
    comparisonsLost: many(rankingComparisons, { relationName: 'loser' }),
    corrections: many(userCorrections),
    editHistory: many(editHistory),
}));

export const contentItemsTagsRelations = relations(contentItemsTags, ({ one }) => ({
    contentItem: one(contentItems, { fields: [contentItemsTags.contentItemId], references: [contentItems.id] }),
    tag: one(tags, { fields: [contentItemsTags.tagId], references: [tags.id] }),
}));

export const contentItemsCategoriesRelations = relations(contentItemsCategories, ({ one }) => ({
    contentItem: one(contentItems, { fields: [contentItemsCategories.contentItemId], references: [contentItems.id] }),
    category: one(categories, { fields: [contentItemsCategories.categoryId], references: [categories.id] }),
}));

// ============= INFERRED TYPES =============
// Use these types throughout the app for type safety instead of 'any'

export type User = InferSelectModel<typeof users>;
export type NewUser = InferInsertModel<typeof users>;

export type ContentItem = InferSelectModel<typeof contentItems>;
export type NewContentItem = InferInsertModel<typeof contentItems>;

export type Tag = InferSelectModel<typeof tags>;
export type NewTag = InferInsertModel<typeof tags>;

export type Category = InferSelectModel<typeof categories>;
export type NewCategory = InferInsertModel<typeof categories>;

export type ContentItemTag = InferSelectModel<typeof contentItemsTags>;
export type ContentItemCategory = InferSelectModel<typeof contentItemsCategories>;

export type ContentRelationship = InferSelectModel<typeof contentRelationships>;
export type NewContentRelationship = InferInsertModel<typeof contentRelationships>;

export type RankingComparison = InferSelectModel<typeof rankingComparisons>;
export type NewRankingComparison = InferInsertModel<typeof rankingComparisons>;

export type UserCorrection = InferSelectModel<typeof userCorrections>;
export type EditHistoryEntry = InferSelectModel<typeof editHistory>;
export type DeletedItem = InferSelectModel<typeof deletedItems>;
export type UserPreference = InferSelectModel<typeof userPreferences>;

// Type for ContentItem with loaded relations (tags and categories)
export type ContentItemWithRelations = ContentItem & {
    tags: Array<{ tag: Tag }>;
    categories: Array<{ category: Category }>;
};
