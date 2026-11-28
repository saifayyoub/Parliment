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
        (SELECT count(*)::int FROM raw_artifacts WHERE storage_uri IS NOT NULL) AS artifacts_with_storage
    `);
    const row = result.rows[0] as
      | {
          sittings: number;
          questions: number;
          gazette_issues: number;
          artifacts_with_storage: number;
        }
      | undefined;
    const counts = {
      sittings: row?.sittings ?? 0,
      questions: row?.questions ?? 0,
      gazetteIssues: row?.gazette_issues ?? 0,
      artifactsWithStorage: row?.artifacts_with_storage ?? 0,
    };

    return NextResponse.json({
      ok: true,
      database: "connected",
      loaded: counts.sittings > 0 || counts.questions > 0 || counts.gazetteIssues > 0,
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
