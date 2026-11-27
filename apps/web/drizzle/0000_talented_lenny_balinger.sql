CREATE TYPE "public"."chamber_code" AS ENUM('representants', 'conseillers');--> statement-breakpoint
CREATE TYPE "public"."document_type" AS ENUM('minutes', 'agenda', 'video', 'committee_report', 'bill_text', 'gazette_pdf', 'activity_report', 'thematic_report', 'other');--> statement-breakpoint
CREATE TYPE "public"."extraction_quality" AS ENUM('high', 'medium', 'low', 'unverified');--> statement-breakpoint
CREATE TYPE "public"."question_status" AS ENUM('answered', 'unanswered', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."question_type" AS ENUM('oral', 'written', 'monthly_oral');--> statement-breakpoint
CREATE TYPE "public"."sitting_kind" AS ENUM('plenary', 'oral_questions', 'monthly_questions', 'legislation', 'head_of_government', 'public_policy', 'special', 'joint', 'other');--> statement-breakpoint
CREATE TABLE "bill_documents" (
	"bill_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"role" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber_id" uuid NOT NULL,
	"legislature_id" uuid,
	"bill_number_ar" text,
	"title_ar" text,
	"title_fr" text,
	"origin" text,
	"stage_label_ar" text,
	"source_url" text NOT NULL,
	"source_fetched_at" timestamp with time zone,
	"raw_artifact_id" uuid,
	"extraction_quality" "extraction_quality" DEFAULT 'unverified' NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chambers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" "chamber_code" NOT NULL,
	"name_ar" text NOT NULL,
	"name_fr" text,
	CONSTRAINT "chambers_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_type" "document_type" NOT NULL,
	"original_filename" text,
	"source_url" text NOT NULL,
	"source_fetched_at" timestamp with time zone,
	"raw_artifact_id" uuid,
	"storage_uri" text,
	"sha256" text,
	"bytes" integer,
	"mime_type" text,
	"published_date" date,
	"language" text DEFAULT 'ar',
	"text_ar" text,
	"text_fr" text,
	"ocr_applied" boolean DEFAULT false NOT NULL,
	"extraction_quality" "extraction_quality" DEFAULT 'unverified' NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL,
	"is_authoritative" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gazette_issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber_id" uuid NOT NULL,
	"issue_number" integer NOT NULL,
	"published_date" date,
	"index_text_ar" text,
	"document_id" uuid,
	"latest_flag" boolean DEFAULT false NOT NULL,
	"source_url" text NOT NULL,
	"source_fetched_at" timestamp with time zone NOT NULL,
	"raw_artifact_id" uuid
);
--> statement-breakpoint
CREATE TABLE "legislative_years" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legislature_id" uuid NOT NULL,
	"label" text NOT NULL,
	"start_date" date,
	"end_date" date
);
--> statement-breakpoint
CREATE TABLE "legislatures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"label_ar" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"status" text DEFAULT 'unknown',
	"source_url" text,
	"source_fetched_at" timestamp with time zone,
	"raw_artifact_id" uuid
);
--> statement-breakpoint
CREATE TABLE "overrides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_table" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"field" text NOT NULL,
	"value_json" jsonb,
	"reason" text NOT NULL,
	"author" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber_id" uuid NOT NULL,
	"legislature_id" uuid,
	"question_type" "question_type" NOT NULL,
	"official_number" integer,
	"subject_ar" text,
	"body_ar" text,
	"asked_date" date,
	"answer_date" date,
	"answer_text_ar" text,
	"status" "question_status" DEFAULT 'unknown' NOT NULL,
	"ministry" text,
	"sitting_id" uuid,
	"source_url" text NOT NULL,
	"source_fetched_at" timestamp with time zone NOT NULL,
	"raw_artifact_id" uuid,
	"extraction_quality" "extraction_quality" DEFAULT 'unverified' NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raw_artifacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sha256" text NOT NULL,
	"source_id" uuid,
	"source_url" text NOT NULL,
	"content_type" text,
	"bytes" integer,
	"fetched_at" timestamp with time zone NOT NULL,
	"storage_uri" text,
	"http_status" integer,
	CONSTRAINT "raw_artifacts_sha256_unique" UNIQUE("sha256")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legislature_id" uuid NOT NULL,
	"scope" text NOT NULL,
	"external_taxonomy_id" text NOT NULL,
	"label_ar" text NOT NULL,
	"kind" text DEFAULT 'ordinary',
	"source_url" text
);
--> statement-breakpoint
CREATE TABLE "sitting_chambers" (
	"sitting_id" uuid NOT NULL,
	"chamber_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sitting_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sitting_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"role" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sittings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber_id" uuid NOT NULL,
	"legislature_id" uuid,
	"legislative_year_id" uuid,
	"session_id" uuid,
	"kind" "sitting_kind" DEFAULT 'other' NOT NULL,
	"sub_type" text,
	"official_number" integer,
	"official_label_ar" text,
	"sitting_date" date,
	"title_ar" text,
	"title_fr" text,
	"agenda_text_ar" text,
	"presiding_officer" text,
	"secretary" text,
	"vote_result" text,
	"source_url" text NOT NULL,
	"source_fetched_at" timestamp with time zone NOT NULL,
	"raw_artifact_id" uuid,
	"extraction_quality" "extraction_quality" DEFAULT 'unverified' NOT NULL,
	"ocr_applied" boolean DEFAULT false NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_assertions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_table" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"field" text NOT NULL,
	"value_json" jsonb,
	"source_url" text NOT NULL,
	"raw_artifact_id" uuid,
	"fetched_at" timestamp with time zone NOT NULL,
	"confidence" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"base_url" text NOT NULL,
	"robots_policy" text,
	"crawl_delay_seconds" integer,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sources_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "bill_documents" ADD CONSTRAINT "bill_documents_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bill_documents" ADD CONSTRAINT "bill_documents_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_legislature_id_legislatures_id_fk" FOREIGN KEY ("legislature_id") REFERENCES "public"."legislatures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gazette_issues" ADD CONSTRAINT "gazette_issues_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gazette_issues" ADD CONSTRAINT "gazette_issues_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gazette_issues" ADD CONSTRAINT "gazette_issues_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legislative_years" ADD CONSTRAINT "legislative_years_legislature_id_legislatures_id_fk" FOREIGN KEY ("legislature_id") REFERENCES "public"."legislatures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legislatures" ADD CONSTRAINT "legislatures_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legislatures" ADD CONSTRAINT "legislatures_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_legislature_id_legislatures_id_fk" FOREIGN KEY ("legislature_id") REFERENCES "public"."legislatures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_sitting_id_sittings_id_fk" FOREIGN KEY ("sitting_id") REFERENCES "public"."sittings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw_artifacts" ADD CONSTRAINT "raw_artifacts_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_legislature_id_legislatures_id_fk" FOREIGN KEY ("legislature_id") REFERENCES "public"."legislatures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sitting_chambers" ADD CONSTRAINT "sitting_chambers_sitting_id_sittings_id_fk" FOREIGN KEY ("sitting_id") REFERENCES "public"."sittings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sitting_chambers" ADD CONSTRAINT "sitting_chambers_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sitting_documents" ADD CONSTRAINT "sitting_documents_sitting_id_sittings_id_fk" FOREIGN KEY ("sitting_id") REFERENCES "public"."sittings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sitting_documents" ADD CONSTRAINT "sitting_documents_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sittings" ADD CONSTRAINT "sittings_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sittings" ADD CONSTRAINT "sittings_legislature_id_legislatures_id_fk" FOREIGN KEY ("legislature_id") REFERENCES "public"."legislatures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sittings" ADD CONSTRAINT "sittings_legislative_year_id_legislative_years_id_fk" FOREIGN KEY ("legislative_year_id") REFERENCES "public"."legislative_years"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sittings" ADD CONSTRAINT "sittings_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sittings" ADD CONSTRAINT "sittings_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_assertions" ADD CONSTRAINT "source_assertions_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bill_documents_idx" ON "bill_documents" USING btree ("bill_id","document_id","role");--> statement-breakpoint
CREATE UNIQUE INDEX "bills_source_idx" ON "bills" USING btree ("source_url");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_source_idx" ON "documents" USING btree ("source_url");--> statement-breakpoint
CREATE UNIQUE INDEX "gazette_identity_idx" ON "gazette_issues" USING btree ("chamber_id","issue_number");--> statement-breakpoint
CREATE UNIQUE INDEX "gazette_source_idx" ON "gazette_issues" USING btree ("source_url");--> statement-breakpoint
CREATE INDEX "gazette_fts_idx" ON "gazette_issues" USING gin (to_tsvector('simple', coalesce("index_text_ar", '')));--> statement-breakpoint
CREATE INDEX "overrides_entity_idx" ON "overrides" USING btree ("entity_table","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "questions_identity_idx" ON "questions" USING btree ("chamber_id","question_type","official_number");--> statement-breakpoint
CREATE UNIQUE INDEX "questions_source_idx" ON "questions" USING btree ("source_url");--> statement-breakpoint
CREATE INDEX "questions_fts_idx" ON "questions" USING gin (to_tsvector('simple', coalesce("subject_ar", '') || ' ' || coalesce("body_ar", '')));--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_scope_taxonomy_idx" ON "sessions" USING btree ("scope","external_taxonomy_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sitting_chambers_idx" ON "sitting_chambers" USING btree ("sitting_id","chamber_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sitting_documents_idx" ON "sitting_documents" USING btree ("sitting_id","document_id","role");--> statement-breakpoint
CREATE UNIQUE INDEX "sittings_identity_idx" ON "sittings" USING btree ("chamber_id","official_number","sitting_date");--> statement-breakpoint
CREATE UNIQUE INDEX "sittings_source_idx" ON "sittings" USING btree ("source_url");--> statement-breakpoint
CREATE INDEX "sittings_date_idx" ON "sittings" USING btree ("sitting_date");--> statement-breakpoint
CREATE INDEX "sittings_fts_idx" ON "sittings" USING gin (to_tsvector('simple', coalesce("title_ar", '') || ' ' || coalesce("agenda_text_ar", '')));--> statement-breakpoint
CREATE INDEX "assertions_entity_idx" ON "source_assertions" USING btree ("entity_table","entity_id");