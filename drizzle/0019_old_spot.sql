ALTER TABLE "inquiry_items" DROP CONSTRAINT "inquiry_items_line_unique";--> statement-breakpoint
ALTER TABLE "inquiry_items" ADD COLUMN "layout" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "layout_variants" text[];--> statement-breakpoint
ALTER TABLE "inquiry_items" ADD CONSTRAINT "inquiry_items_line_unique" UNIQUE NULLS NOT DISTINCT("inquiry_id","product_id","polish","fibers","layout");--> statement-breakpoint
-- Every model is offered in both variants until an admin narrows it (the owner wants the choice for each product).
UPDATE "products" SET "layout_variants" = ARRAY['standard', 'crossed'] WHERE "layout_variants" IS NULL;
