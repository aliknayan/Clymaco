CREATE TYPE "public"."confidence" AS ENUM('high', 'medium', 'low');--> statement-breakpoint
CREATE TYPE "public"."determination_source" AS ENUM('diagnostic', 'profile');--> statement-breakpoint
CREATE TYPE "public"."rule_type" AS ENUM('producer_test', 'registration', 'ar_requirement', 'threshold', 'data_duty');--> statement-breakpoint
CREATE TYPE "public"."verdict" AS ENUM('A', 'B', 'C', 'D');--> statement-breakpoint
CREATE TABLE "determination" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"source" "determination_source" NOT NULL,
	"diagnostic_response_id" text,
	"input_snapshot" jsonb NOT NULL,
	"ruleset_version" text NOT NULL,
	"evaluated_on" date NOT NULL,
	"run_on" timestamp with time zone DEFAULT now() NOT NULL,
	"run_by" text
);
--> statement-breakpoint
CREATE TABLE "obligation" (
	"id" text PRIMARY KEY NOT NULL,
	"determination_id" text NOT NULL,
	"market_code" text NOT NULL,
	"stream_code" text NOT NULL,
	"channel_ref" text NOT NULL,
	"verdict" "verdict" NOT NULL,
	"legal_basis" text,
	"source_url" text,
	"verified_on" date,
	"confidence" "confidence",
	"obligated_party" text,
	"registration_required" boolean,
	"ar_required" boolean,
	"ar_basis" text,
	"threshold_result" jsonb,
	"deadline_hint" text,
	"next_review" date,
	"open_items" text[] DEFAULT '{}' NOT NULL,
	"fired_rule_ids" text[] DEFAULT '{}' NOT NULL,
	"stale_basis" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rule" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"version" integer NOT NULL,
	"market_code" text NOT NULL,
	"stream_code" text NOT NULL,
	"rule_type" "rule_type" NOT NULL,
	"logic" jsonb NOT NULL,
	"effect" jsonb NOT NULL,
	"legal_ref" text NOT NULL,
	"source_url" text NOT NULL,
	"verified_on" date NOT NULL,
	"effective_from" date,
	"effective_to" date,
	"confidence" "confidence" NOT NULL,
	"superseded_by" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ruleset" (
	"version" text PRIMARY KEY NOT NULL,
	"rule_ids" jsonb NOT NULL,
	"note" text,
	"published_by" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "determination" ADD CONSTRAINT "determination_org_id_org_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."org"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "determination" ADD CONSTRAINT "determination_diagnostic_response_id_diagnostic_response_id_fk" FOREIGN KEY ("diagnostic_response_id") REFERENCES "public"."diagnostic_response"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "determination" ADD CONSTRAINT "determination_ruleset_version_ruleset_version_fk" FOREIGN KEY ("ruleset_version") REFERENCES "public"."ruleset"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "determination" ADD CONSTRAINT "determination_run_by_user_id_fk" FOREIGN KEY ("run_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obligation" ADD CONSTRAINT "obligation_determination_id_determination_id_fk" FOREIGN KEY ("determination_id") REFERENCES "public"."determination"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rule" ADD CONSTRAINT "rule_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ruleset" ADD CONSTRAINT "ruleset_published_by_user_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "determination_org_idx" ON "determination" USING btree ("org_id","run_on");--> statement-breakpoint
CREATE INDEX "determination_diagnostic_idx" ON "determination" USING btree ("diagnostic_response_id");--> statement-breakpoint
CREATE INDEX "obligation_determination_idx" ON "obligation" USING btree ("determination_id");--> statement-breakpoint
CREATE INDEX "obligation_market_idx" ON "obligation" USING btree ("market_code","stream_code");--> statement-breakpoint
CREATE UNIQUE INDEX "rule_key_version_unique" ON "rule" USING btree ("key","version");--> statement-breakpoint
CREATE INDEX "rule_market_stream_idx" ON "rule" USING btree ("market_code","stream_code");--> statement-breakpoint
CREATE INDEX "rule_verified_idx" ON "rule" USING btree ("verified_on");