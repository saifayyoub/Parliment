import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const chamberCode = pgEnum("chamber_code", ["representants", "conseillers"]);
export const sittingKind = pgEnum("sitting_kind", [
  "plenary",
  "oral_questions",
  "monthly_questions",
  "legislation",
  "head_of_government",
  "public_policy",
  "special",
  "joint",
  "other",
]);
export const documentType = pgEnum("document_type", [
  "minutes",
  "agenda",
  "video",
  "committee_report",
  "bill_text",
  "gazette_pdf",
  "activity_report",
  "thematic_report",
  "other",
]);
export const questionType = pgEnum("question_type", ["oral", "written", "monthly_oral"]);
export const questionStatus = pgEnum("question_status", ["answered", "unanswered", "unknown"]);
export const extractionQuality = pgEnum("extraction_quality", [
  "high",
  "medium",
  "low",
  "unverified",
]);

export const sources = pgTable("sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  baseUrl: text("base_url").notNull(),
  robotsPolicy: text("robots_policy"),
  crawlDelaySeconds: integer("crawl_delay_seconds"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rawArtifacts = pgTable("raw_artifacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  sha256: text("sha256").notNull().unique(),
  sourceId: uuid("source_id").references(() => sources.id),
  sourceUrl: text("source_url").notNull(),
  contentType: text("content_type"),
  bytes: integer("bytes"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
  storageUri: text("storage_uri"),
  httpStatus: integer("http_status"),
});

export const chambers = pgTable("chambers", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: chamberCode("code").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameFr: text("name_fr"),
});

export const legislatures = pgTable("legislatures", {
  id: uuid("id").primaryKey().defaultRandom(),
  chamberId: uuid("chamber_id")
    .references(() => chambers.id)
    .notNull(),
  ordinal: integer("ordinal").notNull(),
  labelAr: text("label_ar").notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
  status: text("status").default("unknown"),
  sourceUrl: text("source_url"),
  sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }),
  rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
});

export const legislativeYears = pgTable("legislative_years", {
  id: uuid("id").primaryKey().defaultRandom(),
  legislatureId: uuid("legislature_id")
    .references(() => legislatures.id)
    .notNull(),
  label: text("label").notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legislatureId: uuid("legislature_id")
      .references(() => legislatures.id)
      .notNull(),
    scope: text("scope").notNull(),
    externalTaxonomyId: text("external_taxonomy_id").notNull(),
    labelAr: text("label_ar").notNull(),
    kind: text("kind").default("ordinary"),
    sourceUrl: text("source_url"),
  },
  (table) => [
    uniqueIndex("sessions_scope_taxonomy_idx").on(table.scope, table.externalTaxonomyId),
  ],
);

export const sittings = pgTable(
  "sittings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chamberId: uuid("chamber_id")
      .references(() => chambers.id)
      .notNull(),
    legislatureId: uuid("legislature_id").references(() => legislatures.id),
    legislativeYearId: uuid("legislative_year_id").references(() => legislativeYears.id),
    sessionId: uuid("session_id").references(() => sessions.id),
    kind: sittingKind("kind").notNull().default("other"),
    subType: text("sub_type"),
    officialNumber: integer("official_number"),
    officialLabelAr: text("official_label_ar"),
    sittingDate: date("sitting_date"),
    titleAr: text("title_ar"),
    titleFr: text("title_fr"),
    agendaTextAr: text("agenda_text_ar"),
    presidingOfficer: text("presiding_officer"),
    secretary: text("secretary"),
    voteResult: text("vote_result"),
    sourceUrl: text("source_url").notNull(),
    sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }).notNull(),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
    extractionQuality: extractionQuality("extraction_quality").default("unverified").notNull(),
    ocrApplied: boolean("ocr_applied").default(false).notNull(),
    needsReview: boolean("needs_review").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("sittings_identity_idx").on(
      table.chamberId,
      table.officialNumber,
      table.sittingDate,
    ),
    uniqueIndex("sittings_source_idx").on(table.sourceUrl),
    index("sittings_date_idx").on(table.sittingDate),
    index("sittings_fts_idx").using(
      "gin",
      sql`to_tsvector('simple', coalesce(${table.titleAr}, '') || ' ' || coalesce(${table.agendaTextAr}, ''))`,
    ),
  ],
);

export const sittingChambers = pgTable(
  "sitting_chambers",
  {
    sittingId: uuid("sitting_id")
      .references(() => sittings.id)
      .notNull(),
    chamberId: uuid("chamber_id")
      .references(() => chambers.id)
      .notNull(),
  },
  (table) => [
    uniqueIndex("sitting_chambers_idx").on(table.sittingId, table.chamberId),
  ],
);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentType: documentType("document_type").notNull(),
    originalFilename: text("original_filename"),
    sourceUrl: text("source_url").notNull(),
    sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
    storageUri: text("storage_uri"),
    sha256: text("sha256"),
    bytes: integer("bytes"),
    mimeType: text("mime_type"),
    publishedDate: date("published_date"),
    language: text("language").default("ar"),
    textAr: text("text_ar"),
    textFr: text("text_fr"),
    ocrApplied: boolean("ocr_applied").default(false).notNull(),
    extractionQuality: extractionQuality("extraction_quality").default("unverified").notNull(),
    needsReview: boolean("needs_review").default(false).notNull(),
    isAuthoritative: boolean("is_authoritative").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("documents_source_idx").on(table.sourceUrl)],
);

export const sittingDocuments = pgTable(
  "sitting_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sittingId: uuid("sitting_id")
      .references(() => sittings.id)
      .notNull(),
    documentId: uuid("document_id")
      .references(() => documents.id)
      .notNull(),
    role: text("role").notNull(),
  },
  (table) => [uniqueIndex("sitting_documents_idx").on(table.sittingId, table.documentId, table.role)],
);

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chamberId: uuid("chamber_id")
      .references(() => chambers.id)
      .notNull(),
    legislatureId: uuid("legislature_id").references(() => legislatures.id),
    billNumberAr: text("bill_number_ar"),
    titleAr: text("title_ar"),
    titleFr: text("title_fr"),
    origin: text("origin"),
    stageLabelAr: text("stage_label_ar"),
    sourceUrl: text("source_url").notNull(),
    sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
    extractionQuality: extractionQuality("extraction_quality").default("unverified").notNull(),
    needsReview: boolean("needs_review").default(false).notNull(),
  },
  (table) => [uniqueIndex("bills_source_idx").on(table.sourceUrl)],
);

export const billDocuments = pgTable(
  "bill_documents",
  {
    billId: uuid("bill_id")
      .references(() => bills.id)
      .notNull(),
    documentId: uuid("document_id")
      .references(() => documents.id)
      .notNull(),
    role: text("role").notNull(),
  },
  (table) => [uniqueIndex("bill_documents_idx").on(table.billId, table.documentId, table.role)],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chamberId: uuid("chamber_id")
      .references(() => chambers.id)
      .notNull(),
    reportKind: text("report_kind").notNull(),
    titleAr: text("title_ar"),
    titleFr: text("title_fr"),
    sectionLabelAr: text("section_label_ar"),
    committeeNameAr: text("committee_name_ar"),
    publishedDate: date("published_date"),
    billId: uuid("bill_id").references(() => bills.id),
    documentId: uuid("document_id").references(() => documents.id),
    sourceUrl: text("source_url").notNull(),
    sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }).notNull(),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
    extractionQuality: extractionQuality("extraction_quality").default("unverified").notNull(),
    needsReview: boolean("needs_review").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("reports_source_idx").on(table.sourceUrl),
    index("reports_kind_idx").on(table.reportKind),
    index("reports_date_idx").on(table.publishedDate),
    index("reports_fts_idx").using(
      "gin",
      sql`to_tsvector('simple', coalesce(${table.titleAr}, '') || ' ' || coalesce(${table.sectionLabelAr}, '') || ' ' || coalesce(${table.committeeNameAr}, ''))`,
    ),
  ],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chamberId: uuid("chamber_id")
      .references(() => chambers.id)
      .notNull(),
    legislatureId: uuid("legislature_id").references(() => legislatures.id),
    questionType: questionType("question_type").notNull(),
    officialNumber: integer("official_number"),
    subjectAr: text("subject_ar"),
    bodyAr: text("body_ar"),
    askedDate: date("asked_date"),
    answerDate: date("answer_date"),
    answerTextAr: text("answer_text_ar"),
    status: questionStatus("status").default("unknown").notNull(),
    ministry: text("ministry"),
    sittingId: uuid("sitting_id").references(() => sittings.id),
    sourceUrl: text("source_url").notNull(),
    sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }).notNull(),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
    extractionQuality: extractionQuality("extraction_quality").default("unverified").notNull(),
    needsReview: boolean("needs_review").default(false).notNull(),
  },
  (table) => [
    uniqueIndex("questions_identity_idx").on(
      table.chamberId,
      table.questionType,
      table.officialNumber,
    ),
    uniqueIndex("questions_source_idx").on(table.sourceUrl),
    index("questions_fts_idx").using(
      "gin",
      sql`to_tsvector('simple', coalesce(${table.subjectAr}, '') || ' ' || coalesce(${table.bodyAr}, ''))`,
    ),
  ],
);

export const gazetteIssues = pgTable(
  "gazette_issues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chamberId: uuid("chamber_id")
      .references(() => chambers.id)
      .notNull(),
    issueNumber: integer("issue_number").notNull(),
    publishedDate: date("published_date"),
    indexTextAr: text("index_text_ar"),
    documentId: uuid("document_id").references(() => documents.id),
    latestFlag: boolean("latest_flag").default(false).notNull(),
    sourceUrl: text("source_url").notNull(),
    sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }).notNull(),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
  },
  (table) => [
    uniqueIndex("gazette_identity_idx").on(table.chamberId, table.issueNumber),
    uniqueIndex("gazette_source_idx").on(table.sourceUrl),
    index("gazette_fts_idx").using(
      "gin",
      sql`to_tsvector('simple', coalesce(${table.indexTextAr}, ''))`,
    ),
  ],
);

export const sourceAssertions = pgTable(
  "source_assertions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityTable: text("entity_table").notNull(),
    entityId: uuid("entity_id").notNull(),
    field: text("field").notNull(),
    valueJson: jsonb("value_json"),
    sourceUrl: text("source_url").notNull(),
    rawArtifactId: uuid("raw_artifact_id").references(() => rawArtifacts.id),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
    confidence: text("confidence"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("assertions_entity_idx").on(table.entityTable, table.entityId)],
);

export const overrides = pgTable(
  "overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityTable: text("entity_table").notNull(),
    entityId: uuid("entity_id").notNull(),
    field: text("field").notNull(),
    valueJson: jsonb("value_json"),
    reason: text("reason").notNull(),
    author: text("author").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (table) => [index("overrides_entity_idx").on(table.entityTable, table.entityId)],
);
