import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  chambers,
  documents,
  gazetteIssues,
  questions,
  sittings,
  sittingDocuments,
} from "@/db/schema";
import { demoGazetteIssues, demoQuestions, demoSittings } from "./demo-data";
import {
  applyApprovedOverrides,
  approvedOverrideIdsForQuery,
  loadApprovedOverrides,
} from "./override-store";
import type {
  DataResult,
  GazetteRecord,
  LinkedDocument,
  QuestionRecord,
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

function demoResult<T>(items: T[]): DataResult<T> {
  return { items, isDemo: true };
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
  if (!db) return demoResult(demoSittings);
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
    if (rows.length === 0 && !(await databaseHasRecords(db))) return demoResult(demoSittings);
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
    return demoResult(demoSittings);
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

export async function searchRecords(query: string): Promise<DataResult<SearchRecord>> {
  const clean = query.trim();
  if (!clean) return { items: [], isDemo: false };
  const db = getDb();
  if (!db || !(await databaseHasRecords(db))) {
    const needle = clean.toLocaleLowerCase();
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
      isDemo: false,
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
      ],
    };
  } catch (error) {
    console.error("searchRecords failed", error);
    return { items: [], isDemo: false };
  }
}
