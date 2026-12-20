ALTER TYPE "public"."product_series" ADD VALUE 'hd' BEFORE 'quick-fit';--> statement-breakpoint
ALTER TYPE "public"."product_series" ADD VALUE 'uhd' BEFORE 'quick-fit';--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "fiber_grades" text[];