ALTER TABLE "content_items" ADD COLUMN "processing_status" text DEFAULT 'complete' NOT NULL;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "processing_error" text;--> statement-breakpoint
ALTER TABLE "content_relationships" ADD CONSTRAINT "content_relationships_unique_pair" UNIQUE("item_a_id","item_b_id");