ALTER TABLE "content_items" ADD COLUMN "processing_status" text DEFAULT 'complete' NOT NULL;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "processing_error" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "archived_at" timestamp;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "content_items_archived_idx" ON "content_items" ("user_id", "archived", "archived_at");--> statement-breakpoint
ALTER TABLE "content_relationships" ADD CONSTRAINT "content_relationships_unique_pair" UNIQUE("item_a_id","item_b_id");