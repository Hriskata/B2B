CREATE TABLE "product_groups" (
	"key" text PRIMARY KEY NOT NULL,
	"name_bg" text NOT NULL,
	"name_en" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "group_key" text;--> statement-breakpoint
-- contract: the foreign key is on a new, empty column, so no existing row or older release is affected.
ALTER TABLE "products" ADD CONSTRAINT "products_group_key_product_groups_key_fk" FOREIGN KEY ("group_key") REFERENCES "public"."product_groups"("key") ON DELETE no action ON UPDATE no action;