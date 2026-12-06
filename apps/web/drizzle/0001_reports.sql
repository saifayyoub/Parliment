CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber_id" uuid NOT NULL,
	"report_kind" text NOT NULL,
	"title_ar" text,
	"title_fr" text,
	"section_label_ar" text,
	"committee_name_ar" text,
	"published_date" date,
	"bill_id" uuid,
	"document_id" uuid,
	"source_url" text NOT NULL,
	"source_fetched_at" timestamp with time zone NOT NULL,
	"raw_artifact_id" uuid,
	"extraction_quality" "extraction_quality" DEFAULT 'unverified' NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_chamber_id_chambers_id_fk" FOREIGN KEY ("chamber_id") REFERENCES "public"."chambers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_raw_artifact_id_raw_artifacts_id_fk" FOREIGN KEY ("raw_artifact_id") REFERENCES "public"."raw_artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reports_source_idx" ON "reports" USING btree ("source_url");--> statement-breakpoint
CREATE INDEX "reports_kind_idx" ON "reports" USING btree ("report_kind");--> statement-breakpoint
CREATE INDEX "reports_date_idx" ON "reports" USING btree ("published_date");--> statement-breakpoint
CREATE INDEX "reports_fts_idx" ON "reports" USING gin (to_tsvector('simple', coalesce("title_ar", '') || ' ' || coalesce("section_label_ar", '') || ' ' || coalesce("committee_name_ar", '')));
