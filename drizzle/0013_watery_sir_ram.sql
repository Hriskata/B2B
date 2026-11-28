CREATE TABLE "inquiry_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"inquiry_id" uuid NOT NULL,
	"status" text NOT NULL,
	"changed_by_admin_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiry_status_history_known" CHECK ("inquiry_status_history"."status" in ('received', 'confirmed', 'sent', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "status" text DEFAULT 'received' NOT NULL;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "status_changed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "lang" text DEFAULT 'bg' NOT NULL;--> statement-breakpoint
ALTER TABLE "inquiry_status_history" ADD CONSTRAINT "inquiry_status_history_inquiry_id_inquiries_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."inquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_status_history" ADD CONSTRAINT "inquiry_status_history_changed_by_admin_id_admins_id_fk" FOREIGN KEY ("changed_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inquiry_status_history_inquiry_id_idx" ON "inquiry_status_history" USING btree ("inquiry_id");--> statement-breakpoint
CREATE INDEX "inquiries_user_id_idx" ON "inquiries" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_status_known" CHECK ("inquiries"."status" in ('received', 'confirmed', 'sent', 'rejected'));--> statement-breakpoint
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_lang_known" CHECK ("inquiries"."lang" in ('bg', 'en'));
--> statement-breakpoint
INSERT INTO "inquiry_status_history" ("inquiry_id", "status", "created_at") SELECT "id", 'received', "created_at" FROM "inquiries";
