import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  billDocuments,
  bills,
  chambers,
  documents,
  gazetteIssues,
  questions,
  reports,
  sittings,
  sittingDocuments,
} from "@/db/schema";
import {
  demoBills,
  demoGazetteIssues,
  demoQuestions,
  demoReports,
  demoSittings,
} from "./demo-data";
import {
  applyApprovedOverrides,
  approvedOverrideIdsForQuery,
  loadApprovedOverrides,
} from "./override-store";
import type {
  BillDetail,
  BillRecord,
  DataResult,
  GazetteRecord,
  LinkedBill,
  LinkedDocument,
  QuestionRecord,
  ReportDetail,
  ReportKind,
  ReportRecord,
  SearchRecord,
  SittingRecord,
} from "./types";

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function chamberNames(code: string | null | undefined) {
  if (code === "conseillers") {
    return {
      code: "conseillers" as const,
      ar: "مجلس المستشارين",
      fr: "Chambre des conseillers",
    };
  }
  return {
    code: "representants" as const,
    ar: "مجلس النواب",
    fr: "Chambre des représentants",
  };
}

async function sittingDocumentsFor(db: NonNullable<ReturnType<typeof getDb>>) {
  const rows = await db
    .select({
      sittingId: sittingDocuments.sittingId,
      role: sittingDocuments.role,
      label: documents.originalFilename,
      sourceUrl: documents.sourceUrl,
    })
    .from(sittingDocuments)
    .innerJoin(documents, eq(sittingDocuments.documentId, documents.id));

  const grouped = new Map<string, LinkedDocument[]>();
  for (const row of rows) {
    const list = grouped.get(row.sittingId) ?? [];
    list.push({
      role: (row.role as LinkedDocument["role"]) ?? "other",
      labelAr: row.label ?? row.sourceUrl,
      labelFr: row.label ?? row.sourceUrl,
      sourceUrl: row.sourceUrl,
    });
    grouped.set(row.sittingId, list);
  }
  return grouped;
}

async function billDocumentsFor(db: NonNullable<ReturnType<typeof getDb>>) {
  const rows = await db
    .select({
      billId: billDocuments.billId,
      role: billDocuments.role,
      label: documents.originalFilename,
      sourceUrl: documents.sourceUrl,
    })
    .from(billDocuments)
    .innerJoin(documents, eq(billDocuments.documentId, documents.id));

  const grouped = new Map<string, LinkedDocument[]>();
  for (const row of rows) {
    const list = grouped.get(row.billId) ?? [];
    list.push({
      role: (row.role as LinkedDocument["role"]) || "other",
      labelAr: row.label ?? row.sourceUrl,
      labelFr: row.label ?? row.sourceUrl,
      sourceUrl: row.sourceUrl,
    });
    grouped.set(row.billId, list);
  }
  return grouped;
}

type BillRow = {
  id: string;
  chamberCode: string | null;
  billNumberAr: string | null;
  titleAr: string | null;
  titleFr: string | null;
  origin: string | null;
  stageLabelAr: string | null;
  sourceUrl: string;
  sourceFetchedAt: Date | null;
};

type ReportRow = {
  id: string;
  chamberCode: string | null;
  reportKind: string;
  titleAr: string | null;
  titleFr: string | null;
  sectionLabelAr: string | null;
  committeeNameAr: string | null;
  publishedDate: string | null;
  sourceUrl: string;
  sourceFetchedAt: Date | null;
  documentUrl: string | null;
  documentLabel: string | null;
  linkedBillId: string | null;
  linkedBillNumberAr: string | null;
  linkedBillTitleAr: string | null;
  linkedBillTitleFr: string | null;
};

type ReportSearchRow = {
  id: string;
  chamberCode: string | null;
  reportKind: string;
  titleAr: string | null;
  titleFr: string | null;
  committeeNameAr: string | null;
  billNumberAr: string | null;
  sourceUrl: string;
  sourceFetchedAt: Date | null;
};

const reportSelection = {
  id: reports.id,
  chamberCode: chambers.code,
  reportKind: reports.reportKind,
  titleAr: reports.titleAr,
  titleFr: reports.titleFr,
  sectionLabelAr: reports.sectionLabelAr,
  committeeNameAr: reports.committeeNameAr,
  publishedDate: reports.publishedDate,
  sourceUrl: reports.sourceUrl,
  sourceFetchedAt: reports.sourceFetchedAt,
  documentUrl: documents.sourceUrl,
  documentLabel: documents.originalFilename,
  linkedBillId: bills.id,
  linkedBillNumberAr: bills.billNumberAr,
  linkedBillTitleAr: bills.titleAr,
  linkedBillTitleFr: bills.titleFr,
};

function normalizeReportKind(value: string): ReportKind {
  return value === "committee" || value === "activity" ? value : "other";
}

function reportDocumentRole(kind: ReportKind): LinkedDocument["role"] {
  if (kind === "committee") return "committee_report";
  if (kind === "activity") return "activity_report";
  return "other";
}

function billRecordFromRow(row: BillRow, documents: LinkedDocument[]): BillRecord {
  const chamber = chamberNames(row.chamberCode);
  return {
    id: row.id,
    chamberCode: chamber.code,
    chamberAr: chamber.ar,
    chamberFr: chamber.fr,
    billNumberAr: row.billNumberAr,
    titleAr: row.titleAr,
    titleFr: row.titleFr,
    origin: row.origin,
    stageLabelAr: row.stageLabelAr,
    sourceUrl: row.sourceUrl,
    fetchedAt: iso(row.sourceFetchedAt) ?? "",
    documents,
  };
}

function reportRecordFromRow(row: ReportRow): ReportRecord {
  const chamber = chamberNames(row.chamberCode);
  const kind = normalizeReportKind(row.reportKind);
  const bill: LinkedBill | null = row.linkedBillId
    ? {
        id: row.linkedBillId,
        billNumberAr: row.linkedBillNumberAr,
        titleAr: row.linkedBillTitleAr,
        titleFr: row.linkedBillTitleFr,
      }
    : null;

  return {
    id: row.id,
    chamberCode: chamber.code,
    chamberAr: chamber.ar,
    chamberFr: chamber.fr,
    reportKind: kind,
    titleAr: row.titleAr,
    titleFr: row.titleFr,
    sectionLabelAr: row.sectionLabelAr,
    committeeNameAr: row.committeeNameAr,
    publishedDate: row.publishedDate,
    bill,
    document: row.documentUrl
      ? {
          role: reportDocumentRole(kind),
          labelAr: row.documentLabel ?? row.documentUrl,
          labelFr: row.documentLabel ?? row.documentUrl,
          sourceUrl: row.documentUrl,
        }
      : null,
    sourceUrl: row.sourceUrl,
    fetchedAt: iso(row.sourceFetchedAt) ?? "",
  };
}

function demoResult<T>(items: T[]): DataResult<T> {
  return { items, isDemo: true };
}

/** The captured snapshot has the full archive; the list pages keep the same 50-row
 * cap as the database query so the home and index pages stay bounded. */
const demoSittingsPage = demoSittings.slice(0, 50);

function searchLabel(...parts: Array<string | null | undefined>): string {
  return parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" — ");
}

/** True once the controlled ingest has written any public records to the database. */
async function databaseHasRecords(db: NonNullable<ReturnType<typeof getDb>>) {
  const tables = [sittings, questions, gazetteIssues];
  for (const table of tables) {
    const rows = await db.select({ id: table.id }).from(table).limit(1);
    if (rows.length > 0) return true;
  }
  return false;
}

export async function listSittings(): Promise<DataResult<SittingRecord>> {
  const db = getDb();
  if (!db) return demoResult(demoSittingsPage);
  try {
    const rows = await db
      .select({
        id: sittings.id,
        chamberCode: chambers.code,
        officialNumber: sittings.officialNumber,
        sittingDate: sittings.sittingDate,
        titleAr: sittings.titleAr,
        titleFr: sittings.titleFr,
        agendaTextAr: sittings.agendaTextAr,
        presidingOfficer: sittings.presidingOfficer,
        secretary: sittings.secretary,
        voteResult: sittings.voteResult,
        kind: sittings.kind,
        sourceUrl: sittings.sourceUrl,
        sourceFetchedAt: sittings.sourceFetchedAt,
      })
      .from(sittings)
      .leftJoin(chambers, eq(sittings.chamberId, chambers.id))
      .orderBy(desc(sittings.sittingDate))
      .limit(50);
    if (rows.length === 0 && !(await databaseHasRecords(db))) return demoResult(demoSittingsPage);
    const docs = await sittingDocumentsFor(db);
    const corrected = await loadApprovedOverrides(
      db,
      "sittings",
      rows.map((row) => row.id),
    );

    return {
      isDemo: false,
      items: rows.map((row) => {
        const chamber = chamberNames(row.chamberCode);
        const record: SittingRecord = {
          id: row.id,
          chamberCode: chamber.code,
          chamberAr: chamber.ar,
          chamberFr: chamber.fr,
          legislatureAr: null,
          legislativeYearAr: null,
          sessionAr: null,
          kind: row.kind,
          officialNumber: row.officialNumber,
          sittingDate: row.sittingDate,
          titleAr: row.titleAr,
          titleFr: row.titleFr,
          agendaTextAr: row.agendaTextAr,
          presidingOfficer: row.presidingOfficer,
          secretary: row.secretary,
          voteResult: row.voteResult,
          sourceUrl: row.sourceUrl,
          fetchedAt: iso(row.sourceFetchedAt) ?? "",
          documents: docs.get(row.id) ?? [],
        };
        return applyApprovedOverrides("sittings", row.id, record, corrected);
      }),
    };
  } catch (error) {
    console.error("listSittings failed, using captured fixtures", error);
    return demoResult(demoSittingsPage);
  }
}

export async function getSitting(id: string): Promise<SittingRecord | null> {
  const demo = demoSittings.find((item) => item.id === id);
  if (demo) return demo;
  const db = getDb();
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const [row] = await db
      .select({
        id: sittings.id,
        chamberCode: chambers.code,
        officialNumber: sittings.officialNumber,
        sittingDate: sittings.sittingDate,
        titleAr: sittings.titleAr,
        titleFr: sittings.titleFr,
        agendaTextAr: sittings.agendaTextAr,
        presidingOfficer: sittings.presidingOfficer,
        secretary: sittings.secretary,
        voteResult: sittings.voteResult,
        kind: sittings.kind,
        sourceUrl: sittings.sourceUrl,
        sourceFetchedAt: sittings.sourceFetchedAt,
      })
      .from(sittings)
      .leftJoin(chambers, eq(sittings.chamberId, chambers.id))
      .where(eq(sittings.id, id))
      .limit(1);
    if (!row) return null;
    const docs = await sittingDocumentsFor(db);
    const corrected = await loadApprovedOverrides(db, "sittings", [row.id]);
    const chamber = chamberNames(row.chamberCode);
    const record: SittingRecord = {
      id: row.id,
      chamberCode: chamber.code,
      chamberAr: chamber.ar,
      chamberFr: chamber.fr,
      legislatureAr: null,
      legislativeYearAr: null,
      sessionAr: null,
      kind: row.kind,
      officialNumber: row.officialNumber,
      sittingDate: row.sittingDate,
      titleAr: row.titleAr,
      titleFr: row.titleFr,
      agendaTextAr: row.agendaTextAr,
      presidingOfficer: row.presidingOfficer,
      secretary: row.secretary,
      voteResult: row.voteResult,
      sourceUrl: row.sourceUrl,
      fetchedAt: iso(row.sourceFetchedAt) ?? "",
      documents: docs.get(row.id) ?? [],
    };
    return applyApprovedOverrides("sittings", row.id, record, corrected);
  } catch (error) {
    console.error("getSitting failed", error);
    return null;
  }
}

export async function listBills(): Promise<DataResult<BillRecord>> {
  const db = getDb();
  if (!db) return demoResult(demoBills);
  try {
    const rows = await db
      .select({
        id: bills.id,
        chamberCode: chambers.code,
        billNumberAr: bills.billNumberAr,
        titleAr: bills.titleAr,
        titleFr: bills.titleFr,
        origin: bills.origin,
        stageLabelAr: bills.stageLabelAr,
        sourceUrl: bills.sourceUrl,
        sourceFetchedAt: bills.sourceFetchedAt,
      })
      .from(bills)
      .leftJoin(chambers, eq(bills.chamberId, chambers.id))
      .orderBy(desc(bills.sourceFetchedAt), desc(bills.id))
      .limit(100);
    // Until the Phase 7 load is applied to the database this app is pointed at, an empty
    // bills table means the captured Phase 7 fixtures are the best available public data.
    if (rows.length === 0) return demoResult(demoBills);
    const docs = await billDocumentsFor(db);
    return {
      isDemo: false,
      items: rows.map((row) => billRecordFromRow(row, docs.get(row.id) ?? [])),
    };
  } catch (error) {
    console.error("listBills failed, using captured fixtures", error);
    return demoResult(demoBills);
  }
}

export async function getBill(id: string): Promise<BillDetail | null> {
  const demo = demoBills.find((item) => item.id === id);
  if (demo) {
    return {
      ...demo,
      isDemo: true,
      reports: demoReports.filter((report) => report.bill?.id === demo.id),
    };
  }
  const db = getDb();
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const [row] = await db
      .select({
        id: bills.id,
        chamberCode: chambers.code,
        billNumberAr: bills.billNumberAr,
        titleAr: bills.titleAr,
        titleFr: bills.titleFr,
        origin: bills.origin,
        stageLabelAr: bills.stageLabelAr,
        sourceUrl: bills.sourceUrl,
        sourceFetchedAt: bills.sourceFetchedAt,
      })
      .from(bills)
      .leftJoin(chambers, eq(bills.chamberId, chambers.id))
      .where(eq(bills.id, id))
      .limit(1);
    if (!row) return null;
    const docs = await billDocumentsFor(db);
    const bill = billRecordFromRow(row, docs.get(row.id) ?? []);

    let linkedReports: ReportRecord[] = [];
    try {
      const reportRows = await db
        .select(reportSelection)
        .from(reports)
        .leftJoin(chambers, eq(reports.chamberId, chambers.id))
        .leftJoin(documents, eq(reports.documentId, documents.id))
        .leftJoin(bills, eq(reports.billId, bills.id))
        .where(eq(reports.billId, row.id))
        .orderBy(desc(reports.publishedDate), desc(reports.sourceFetchedAt));
      linkedReports = reportRows.map(reportRecordFromRow);
    } catch (error) {
      console.error("getBill reports failed", error);
    }

    return { ...bill, isDemo: false, reports: linkedReports };
  } catch (error) {
    console.error("getBill failed", error);
    return null;
  }
}

export async function listReports(): Promise<DataResult<ReportRecord>> {
  const db = getDb();
  if (!db) return demoResult(demoReports);
  try {
    const rows = await db
      .select(reportSelection)
      .from(reports)
      .leftJoin(chambers, eq(reports.chamberId, chambers.id))
      .leftJoin(documents, eq(reports.documentId, documents.id))
      .leftJoin(bills, eq(reports.billId, bills.id))
      .orderBy(sql`${reports.publishedDate} DESC NULLS LAST`, desc(reports.sourceFetchedAt))
      .limit(200);
    // Same fallback as bills: an empty reports table must not hide the captured
    // Phase 7 reports while the database load is pending.
    if (rows.length === 0) return demoResult(demoReports);
    return {
      isDemo: false,
      items: rows.map(reportRecordFromRow),
    };
  } catch (error) {
    console.error("listReports failed, using captured fixtures", error);
    return demoResult(demoReports);
  }
}

export async function getReport(id: string): Promise<ReportDetail | null> {
  const demo = demoReports.find((item) => item.id === id);
  if (demo) return { ...demo, isDemo: true };
  const db = getDb();
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const [row] = await db
      .select(reportSelection)
      .from(reports)
      .leftJoin(chambers, eq(reports.chamberId, chambers.id))
      .leftJoin(documents, eq(reports.documentId, documents.id))
      .leftJoin(bills, eq(reports.billId, bills.id))
      .where(eq(reports.id, id))
      .limit(1);
    return row ? { ...reportRecordFromRow(row), isDemo: false } : null;
  } catch (error) {
    console.error("getReport failed", error);
    return null;
  }
}

export async function listQuestions(): Promise<DataResult<QuestionRecord>> {
  const db = getDb();
  if (!db) return demoResult(demoQuestions);
  try {
    const rows = await db
      .select({
        id: questions.id,
        chamberCode: chambers.code,
        questionType: questions.questionType,
        officialNumber: questions.officialNumber,
        subjectAr: questions.subjectAr,
        bodyAr: questions.bodyAr,
        askedDate: questions.askedDate,
        answerDate: questions.answerDate,
        answerTextAr: questions.answerTextAr,
        status: questions.status,
        ministry: questions.ministry,
        sourceUrl: questions.sourceUrl,
        sourceFetchedAt: questions.sourceFetchedAt,
      })
      .from(questions)
      .leftJoin(chambers, eq(questions.chamberId, chambers.id))
      .orderBy(desc(questions.askedDate))
      .limit(50);
    if (rows.length === 0 && !(await databaseHasRecords(db))) return demoResult(demoQuestions);
    const corrected = await loadApprovedOverrides(
      db,
      "questions",
      rows.map((row) => row.id),
    );
    return {
      isDemo: false,
      items: rows.map((row) => {
        const chamber = chamberNames(row.chamberCode);
        const record: QuestionRecord = {
          id: row.id,
          chamberCode: chamber.code,
          chamberAr: chamber.ar,
          chamberFr: chamber.fr,
          questionType: row.questionType,
          officialNumber: row.officialNumber,
          subjectAr: row.subjectAr,
          bodyAr: row.bodyAr,
          askedDate: row.askedDate,
          answerDate: row.answerDate,
          answerTextAr: row.answerTextAr,
          status: row.status,
          ministry: row.ministry,
          groupAr: null,
          sourceUrl: row.sourceUrl,
          fetchedAt: iso(row.sourceFetchedAt) ?? "",
        };
        return applyApprovedOverrides("questions", row.id, record, corrected);
      }),
    };
  } catch (error) {
    console.error("listQuestions failed, using captured fixtures", error);
    return demoResult(demoQuestions);
  }
}

export async function listGazetteIssues(): Promise<DataResult<GazetteRecord>> {
  const db = getDb();
  if (!db) return demoResult(demoGazetteIssues);
  try {
    const rows = await db
      .select({
        id: gazetteIssues.id,
        chamberCode: chambers.code,
        issueNumber: gazetteIssues.issueNumber,
        publishedDate: gazetteIssues.publishedDate,
        indexTextAr: gazetteIssues.indexTextAr,
        sourceUrl: gazetteIssues.sourceUrl,
        sourceFetchedAt: gazetteIssues.sourceFetchedAt,
        documentUrl: documents.sourceUrl,
        documentLabel: documents.originalFilename,
      })
      .from(gazetteIssues)
      .leftJoin(chambers, eq(gazetteIssues.chamberId, chambers.id))
      .leftJoin(documents, eq(gazetteIssues.documentId, documents.id))
      .orderBy(desc(gazetteIssues.publishedDate))
      .limit(50);
    if (rows.length === 0 && !(await databaseHasRecords(db))) return demoResult(demoGazetteIssues);
    const corrected = await loadApprovedOverrides(
      db,
      "gazette_issues",
      rows.map((row) => row.id),
    );
    return {
      isDemo: false,
      items: rows.map((row) => {
        const chamber = chamberNames(row.chamberCode);
        const record: GazetteRecord = {
          id: row.id,
          chamberCode: chamber.code,
          chamberAr: chamber.ar,
          chamberFr: chamber.fr,
          issueNumber: row.issueNumber,
          publishedDate: row.publishedDate,
          indexTextAr: row.indexTextAr,
          sourceUrl: row.sourceUrl,
          fetchedAt: iso(row.sourceFetchedAt) ?? "",
          document: row.documentUrl
            ? {
                role: "gazette_pdf",
                labelAr: row.documentLabel ?? row.documentUrl,
                labelFr: row.documentLabel ?? row.documentUrl,
                sourceUrl: row.documentUrl,
              }
            : null,
        };
        return applyApprovedOverrides("gazette_issues", row.id, record, corrected);
      }),
    };
  } catch (error) {
    console.error("listGazetteIssues failed, using captured fixtures", error);
    return demoResult(demoGazetteIssues);
  }
}

function demoBillSearchRecords(needle: string): SearchRecord[] {
  return demoBills
    .filter((b) =>
      [b.titleAr, b.titleFr, b.billNumberAr, b.origin, b.stageLabelAr, b.chamberAr, b.chamberFr]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
    )
    .map((b) => ({
      id: b.id,
      type: "bill" as const,
      labelAr: searchLabel(b.chamberAr, b.billNumberAr, b.titleAr),
      labelFr: searchLabel(b.chamberFr, b.billNumberAr, b.titleFr ?? b.titleAr),
      hrefSuffix: `/bills/${b.id}`,
      sourceUrl: b.sourceUrl,
      fetchedAt: b.fetchedAt,
    }));
}

function demoReportSearchRecords(needle: string): SearchRecord[] {
  return demoReports
    .filter((r) =>
      [
        r.titleAr,
        r.titleFr,
        r.sectionLabelAr,
        r.committeeNameAr,
        r.bill?.billNumberAr,
        r.chamberAr,
        r.chamberFr,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
    )
    .map((r) => ({
      id: r.id,
      type: "report" as const,
      labelAr: searchLabel(r.chamberAr, r.titleAr ?? r.committeeNameAr, r.bill?.billNumberAr),
      labelFr: searchLabel(r.chamberFr, r.titleFr ?? r.titleAr ?? r.committeeNameAr),
      hrefSuffix: `/reports/${r.id}`,
      sourceUrl: r.sourceUrl,
      fetchedAt: r.fetchedAt,
    }));
}

export async function searchRecords(query: string): Promise<DataResult<SearchRecord>> {
  const clean = query.trim();
  if (!clean) return { items: [], isDemo: false };
  const needle = clean.toLocaleLowerCase();
  const db = getDb();
  if (!db || !(await databaseHasRecords(db))) {
    const items: SearchRecord[] = [
      ...demoSittings.filter((s) =>
        [s.titleAr, s.agendaTextAr, s.officialNumber?.toString()]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(needle),
      ).map((s) => ({
        id: s.id,
        type: "sitting" as const,
        labelAr: `${s.chamberAr} — ${s.titleAr ?? s.officialNumber ?? ""}`,
        labelFr: `${s.chamberFr} — ${s.titleFr ?? s.officialNumber ?? ""}`,
        hrefSuffix: `/sittings/${s.id}`,
        sourceUrl: s.sourceUrl,
        fetchedAt: s.fetchedAt,
      })),
      ...demoQuestions.filter((q) =>
        [q.subjectAr, q.officialNumber?.toString()]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(needle),
      ).map((q) => ({
        id: q.id,
        type: "question" as const,
        labelAr: `${q.chamberAr} — ${q.subjectAr ?? ""}`,
        labelFr: `${q.chamberFr} — ${q.subjectAr ?? ""}`,
        hrefSuffix: "/questions",
        sourceUrl: q.sourceUrl,
        fetchedAt: q.fetchedAt,
      })),
      ...demoGazetteIssues.filter((g) => g.issueNumber.toString().includes(needle)).map((g) => ({
        id: g.id,
        type: "gazette" as const,
        labelAr: `${g.chamberAr} — ${g.issueNumber}`,
        labelFr: `${g.chamberFr} — ${g.issueNumber}`,
        hrefSuffix: "/gazette",
        sourceUrl: g.sourceUrl,
        fetchedAt: g.fetchedAt,
      })),
      ...demoBillSearchRecords(needle),
      ...demoReportSearchRecords(needle),
    ];
    return demoResult(items);
  }

  try {
    const match = sql`plainto_tsquery('simple', ${clean})`;
    const overrideIds = await approvedOverrideIdsForQuery(db, clean);
    const sittingRows = await db
      .select({
        id: sittings.id,
        titleAr: sittings.titleAr,
        titleFr: sittings.titleFr,
        sourceUrl: sittings.sourceUrl,
        sourceFetchedAt: sittings.sourceFetchedAt,
      })
      .from(sittings)
      .where(
        or(
          sql`to_tsvector('simple', coalesce(${sittings.titleAr}, '') || ' ' || coalesce(${sittings.agendaTextAr}, '')) @@ ${match}`,
          sql`${sittings.officialNumber}::text = ${clean}`,
          ...(overrideIds.sittings.length
            ? [inArray(sittings.id, overrideIds.sittings)]
            : []),
        ),
      )
      .limit(30);
    const questionRows = await db
      .select({
        id: questions.id,
        subjectAr: questions.subjectAr,
        sourceUrl: questions.sourceUrl,
        sourceFetchedAt: questions.sourceFetchedAt,
      })
      .from(questions)
      .where(
        or(
          sql`to_tsvector('simple', coalesce(${questions.subjectAr}, '') || ' ' || coalesce(${questions.bodyAr}, '')) @@ ${match}`,
          sql`${questions.officialNumber}::text = ${clean}`,
          ...(overrideIds.questions.length
            ? [inArray(questions.id, overrideIds.questions)]
            : []),
        ),
      )
      .limit(30);
    const gazetteRows = await db
      .select({
        id: gazetteIssues.id,
        issueNumber: gazetteIssues.issueNumber,
        sourceUrl: gazetteIssues.sourceUrl,
        sourceFetchedAt: gazetteIssues.sourceFetchedAt,
      })
      .from(gazetteIssues)
      .where(
        or(
          sql`to_tsvector('simple', coalesce(${gazetteIssues.indexTextAr}, '')) @@ ${match}`,
          sql`${gazetteIssues.issueNumber}::text = ${clean}`,
          ...(overrideIds.gazette_issues.length
            ? [inArray(gazetteIssues.id, overrideIds.gazette_issues)]
            : []),
        ),
      )
      .limit(30);

    const billRows = await db
      .select({
        id: bills.id,
        chamberCode: chambers.code,
        billNumberAr: bills.billNumberAr,
        titleAr: bills.titleAr,
        titleFr: bills.titleFr,
        sourceUrl: bills.sourceUrl,
        sourceFetchedAt: bills.sourceFetchedAt,
      })
      .from(bills)
      .leftJoin(chambers, eq(bills.chamberId, chambers.id))
      .where(
        or(
          sql`to_tsvector('simple', coalesce(${bills.titleAr}, '') || ' ' || coalesce(${bills.titleFr}, '')) @@ ${match}`,
          sql`coalesce(${bills.billNumberAr}, '') ILIKE ${`%${clean}%`}`,
        ),
      )
      .limit(30);

    let reportRows: ReportSearchRow[] = [];
    try {
      reportRows = await db
        .select({
          id: reports.id,
          chamberCode: chambers.code,
          reportKind: reports.reportKind,
          titleAr: reports.titleAr,
          titleFr: reports.titleFr,
          committeeNameAr: reports.committeeNameAr,
          billNumberAr: bills.billNumberAr,
          sourceUrl: reports.sourceUrl,
          sourceFetchedAt: reports.sourceFetchedAt,
        })
        .from(reports)
        .leftJoin(chambers, eq(reports.chamberId, chambers.id))
        .leftJoin(bills, eq(reports.billId, bills.id))
        .where(
          or(
            sql`to_tsvector('simple', coalesce(${reports.titleAr}, '') || ' ' || coalesce(${reports.sectionLabelAr}, '') || ' ' || coalesce(${reports.committeeNameAr}, '')) @@ ${match}`,
            sql`coalesce(${bills.billNumberAr}, '') ILIKE ${`%${clean}%`}`,
          ),
        )
        .orderBy(desc(reports.publishedDate))
        .limit(30);
    } catch (error) {
      // The reports table is created by drizzle/0001_reports.sql; keep search usable
      // while that migration has not been applied yet.
      console.error("searchRecords reports failed", error);
    }

    // The legacy production database already has sittings/questions/gazette rows but
    // no bills or reports. Keep the captured Phase 7 snapshot searchable in that case.
    const fixtureBills = billRows.length === 0 ? demoBillSearchRecords(needle) : [];
    const fixtureReports = reportRows.length === 0 ? demoReportSearchRecords(needle) : [];

    const sittingCorrections = await loadApprovedOverrides(
      db,
      "sittings",
      sittingRows.map((row) => row.id),
    );
    const questionCorrections = await loadApprovedOverrides(
      db,
      "questions",
      questionRows.map((row) => row.id),
    );
    const gazetteCorrections = await loadApprovedOverrides(
      db,
      "gazette_issues",
      gazetteRows.map((row) => row.id),
    );

    return {
      isDemo: fixtureBills.length > 0 || fixtureReports.length > 0,
      items: [
        ...sittingRows.map((row) => {
          const corrected = applyApprovedOverrides(
            "sittings",
            row.id,
            { titleAr: row.titleAr, titleFr: row.titleFr },
            sittingCorrections,
          );
          return {
            id: row.id,
            type: "sitting" as const,
            labelAr: corrected.titleAr ?? row.id,
            labelFr: corrected.titleFr ?? corrected.titleAr ?? row.id,
            hrefSuffix: `/sittings/${row.id}`,
            sourceUrl: row.sourceUrl,
            fetchedAt: iso(row.sourceFetchedAt) ?? "",
          };
        }),
        ...questionRows.map((row) => {
          const corrected = applyApprovedOverrides(
            "questions",
            row.id,
            { subjectAr: row.subjectAr },
            questionCorrections,
          );
          return {
            id: row.id,
            type: "question" as const,
            labelAr: corrected.subjectAr ?? row.id,
            labelFr: corrected.subjectAr ?? row.id,
            hrefSuffix: "/questions",
            sourceUrl: row.sourceUrl,
            fetchedAt: iso(row.sourceFetchedAt) ?? "",
          };
        }),
        ...gazetteRows.map((row) => {
          const corrected = applyApprovedOverrides(
            "gazette_issues",
            row.id,
            { issueNumber: row.issueNumber },
            gazetteCorrections,
          );
          return {
            id: row.id,
            type: "gazette" as const,
            labelAr: `الجريدة الرسمية — ${corrected.issueNumber}`,
            labelFr: `Bulletin officiel — ${corrected.issueNumber}`,
            hrefSuffix: "/gazette",
            sourceUrl: row.sourceUrl,
            fetchedAt: iso(row.sourceFetchedAt) ?? "",
          };
        }),
        ...billRows.map((row) => {
          const chamber = chamberNames(row.chamberCode);
          return {
            id: row.id,
            type: "bill" as const,
            labelAr: searchLabel(chamber.ar, row.billNumberAr, row.titleAr),
            labelFr: searchLabel(chamber.fr, row.billNumberAr, row.titleFr ?? row.titleAr),
            hrefSuffix: `/bills/${row.id}`,
            sourceUrl: row.sourceUrl,
            fetchedAt: iso(row.sourceFetchedAt) ?? "",
          };
        }),
        ...reportRows.map((row) => {
          const chamber = chamberNames(row.chamberCode);
          return {
            id: row.id,
            type: "report" as const,
            labelAr: searchLabel(chamber.ar, row.titleAr ?? row.committeeNameAr, row.billNumberAr),
            labelFr: searchLabel(chamber.fr, row.titleFr ?? row.titleAr ?? row.committeeNameAr),
            hrefSuffix: `/reports/${row.id}`,
            sourceUrl: row.sourceUrl,
            fetchedAt: iso(row.sourceFetchedAt) ?? "",
          };
        }),
        ...fixtureBills,
        ...fixtureReports,
      ],
    };
  } catch (error) {
    console.error("searchRecords failed", error);
    return { items: [], isDemo: false };
  }
}
