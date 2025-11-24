CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"parent_id" uuid,
	"path" text[] NOT NULL,
	"embedding" vector(1536),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "content_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"source" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"raw_content" text,
	"url" text,
	"thumbnail_url" text,
	"embedding" vector(1536),
	"ai_keywords" text[],
	"ai_entities" text[],
	"ai_sentiment" text,
	"ai_confidence" real DEFAULT 0.5,
	"categorization_method" text,
	"elo_rating" real DEFAULT 1500 NOT NULL,
	"comparisons" integer DEFAULT 0 NOT NULL,
	"tournament_round" integer DEFAULT 0,
	"last_compared" timestamp,
	"consumed" boolean DEFAULT false NOT NULL,
	"consumed_at" timestamp,
	"in_top_tier" boolean DEFAULT false NOT NULL,
	"top_tier_since" timestamp,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"platform_id" text,
	"platform_source" text,
	"last_synced" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_items_categories" (
	"content_item_id" uuid NOT NULL,
	"category_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_items_tags" (
	"content_item_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_a_id" uuid NOT NULL,
	"item_b_id" uuid NOT NULL,
	"relationship_type" text NOT NULL,
	"similarity_score" real DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deleted_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"original_data" jsonb NOT NULL,
	"deleted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "edit_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_item_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"field" text NOT NULL,
	"old_value" jsonb,
	"new_value" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ranking_comparisons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"winner_id" uuid NOT NULL,
	"loser_id" uuid NOT NULL,
	"round_number" integer,
	"context" text NOT NULL,
	"category" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"embedding" vector(1536),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tags_name_unique" UNIQUE("name"),
	CONSTRAINT "tags_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "user_corrections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_item_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"ai_suggested" jsonb NOT NULL,
	"user_chose" jsonb NOT NULL,
	"feedback" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"password_hash" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items_categories" ADD CONSTRAINT "content_items_categories_content_item_id_content_items_id_fk" FOREIGN KEY ("content_item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items_categories" ADD CONSTRAINT "content_items_categories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items_tags" ADD CONSTRAINT "content_items_tags_content_item_id_content_items_id_fk" FOREIGN KEY ("content_item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_items_tags" ADD CONSTRAINT "content_items_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_relationships" ADD CONSTRAINT "content_relationships_item_a_id_content_items_id_fk" FOREIGN KEY ("item_a_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_relationships" ADD CONSTRAINT "content_relationships_item_b_id_content_items_id_fk" FOREIGN KEY ("item_b_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deleted_items" ADD CONSTRAINT "deleted_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "edit_history" ADD CONSTRAINT "edit_history_content_item_id_content_items_id_fk" FOREIGN KEY ("content_item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "edit_history" ADD CONSTRAINT "edit_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_comparisons" ADD CONSTRAINT "ranking_comparisons_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_comparisons" ADD CONSTRAINT "ranking_comparisons_winner_id_content_items_id_fk" FOREIGN KEY ("winner_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_comparisons" ADD CONSTRAINT "ranking_comparisons_loser_id_content_items_id_fk" FOREIGN KEY ("loser_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_corrections" ADD CONSTRAINT "user_corrections_content_item_id_content_items_id_fk" FOREIGN KEY ("content_item_id") REFERENCES "public"."content_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_corrections" ADD CONSTRAINT "user_corrections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "categories_parent_idx" ON "categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "content_items_user_id_idx" ON "content_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "content_items_elo_rating_idx" ON "content_items" USING btree ("elo_rating");--> statement-breakpoint
CREATE INDEX "content_items_consumed_idx" ON "content_items" USING btree ("consumed");--> statement-breakpoint
CREATE INDEX "content_items_platform_idx" ON "content_items" USING btree ("platform_source","platform_id");--> statement-breakpoint
CREATE INDEX "content_items_embedding_idx" ON "content_items" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "content_items_search_idx" ON "content_items" USING gin ("title","summary");--> statement-breakpoint
CREATE INDEX "content_items_categories_content_idx" ON "content_items_categories" USING btree ("content_item_id");--> statement-breakpoint
CREATE INDEX "content_items_categories_category_idx" ON "content_items_categories" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "content_items_tags_content_idx" ON "content_items_tags" USING btree ("content_item_id");--> statement-breakpoint
CREATE INDEX "content_items_tags_tag_idx" ON "content_items_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "content_relationships_item_a_idx" ON "content_relationships" USING btree ("item_a_id");--> statement-breakpoint
CREATE INDEX "content_relationships_item_b_idx" ON "content_relationships" USING btree ("item_b_id");--> statement-breakpoint
CREATE INDEX "deleted_items_user_id_idx" ON "deleted_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "deleted_items_deleted_at_idx" ON "deleted_items" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "edit_history_content_item_idx" ON "edit_history" USING btree ("content_item_id");--> statement-breakpoint
CREATE INDEX "ranking_comparisons_user_id_idx" ON "ranking_comparisons" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ranking_comparisons_winner_idx" ON "ranking_comparisons" USING btree ("winner_id");--> statement-breakpoint
CREATE INDEX "ranking_comparisons_loser_idx" ON "ranking_comparisons" USING btree ("loser_id");--> statement-breakpoint
CREATE INDEX "tags_name_idx" ON "tags" USING btree ("name");--> statement-breakpoint
CREATE INDEX "user_corrections_content_item_idx" ON "user_corrections" USING btree ("content_item_id");--> statement-breakpoint
CREATE INDEX "user_corrections_user_idx" ON "user_corrections" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_preferences_user_key_idx" ON "user_preferences" USING btree ("user_id","key");