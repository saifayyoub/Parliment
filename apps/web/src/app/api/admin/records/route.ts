import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { isOverrideEntity } from "@/data/override-fields";
import { lookupRecords } from "@/data/override-store";
import { isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = getDb();
  if (!db) return NextResponse.json({ error: "database unavailable" }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const entity = params.get("entity");
  if (!isOverrideEntity(entity)) {
    return NextResponse.json({ error: "unknown entity" }, { status: 400 });
  }
  const query = params.get("q")?.trim() ?? "";
  if (!query) return NextResponse.json({ items: [] });

  const items = await lookupRecords(db, entity, query);
  return NextResponse.json({ items });
}
