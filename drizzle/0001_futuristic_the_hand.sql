CREATE TYPE "public"."diagnostic_status" AS ENUM('started', 'completed', 'converted');--> statement-breakpoint
CREATE TABLE "diagnostic_response" (
	"id" text PRIMARY KEY NOT NULL,
	"questionnaire_id" text NOT NULL,
	"questionnaire_version" text NOT NULL,
	"answers" jsonb NOT NULL,
	"status" "diagnostic_status" DEFAULT 'started' NOT NULL,
	"company_name" text,
	"contact_email" text,
	"contact_phone" text,
	"source" text,
	"utm_source" text,
	"utm_medium" text,
	"utm_campaign" text,
	"referrer" text,
	"org_id" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "diagnostic_response" ADD CONSTRAINT "diagnostic_response_org_id_org_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."org"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "diagnostic_response_status_idx" ON "diagnostic_response" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "diagnostic_response_org_idx" ON "diagnostic_response" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "diagnostic_response_email_idx" ON "diagnostic_response" USING btree ("contact_email");