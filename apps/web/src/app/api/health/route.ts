import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: true, database: "fixture-fallback" });
  }

  try {
    const result = await db.execute(sql`
      SELECT
        (SELECT count(*)::int FROM sittings) AS sittings,
        (SELECT count(*)::int FROM questions) AS questions,
        (SELECT count(*)::int FROM gazette_issues) AS gazette_issues,
        (SELECT count(*)::int FROM bills) AS bills,
        (SELECT count(*)::int FROM bill_documents) AS bill_documents,
        (SELECT count(*)::int FROM raw_artifacts WHERE storage_uri IS NOT NULL) AS artifacts_with_storage
    `);
    const row = result.rows[0] as
      | {
          sittings: number;
          questions: number;
          gazette_issues: number;
          bills: number;
          bill_documents: number;
          artifacts_with_storage: number;
        }
      | undefined;
    const counts = {
      sittings: row?.sittings ?? 0,
      questions: row?.questions ?? 0,
      gazetteIssues: row?.gazette_issues ?? 0,
      bills: row?.bills ?? 0,
      billDocuments: row?.bill_documents ?? 0,
      reports: 0,
      artifactsWithStorage: row?.artifacts_with_storage ?? 0,
    };

    // The reports table arrives with drizzle/0001_reports.sql. Until that migration is
    // applied the health check still reports the rest of the database instead of failing.
    let reportsTable = false;
    try {
      const reportsResult = await db.execute(sql`SELECT count(*)::int AS reports FROM reports`);
      const reportsRow = reportsResult.rows[0] as { reports: number } | undefined;
      counts.reports = reportsRow?.reports ?? 0;
      reportsTable = true;
    } catch (error) {
      console.error("health reports count unavailable", error);
    }

    return NextResponse.json({
      ok: true,
      database: "connected",
      loaded:
        counts.sittings > 0 ||
        counts.questions > 0 ||
        counts.gazetteIssues > 0 ||
        counts.bills > 0 ||
        counts.reports > 0,
      reportsTable,
      counts,
    });
  } catch (error) {
    console.error("health check database query failed", error);
    return NextResponse.json(
      { ok: false, database: "error", error: "database query failed" },
      { status: 503 },
    );
  }
}
