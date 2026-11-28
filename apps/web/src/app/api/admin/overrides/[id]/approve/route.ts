import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { approveOverride } from "@/data/override-store";
import { isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = getDb();
  if (!db) return NextResponse.json({ error: "database unavailable" }, { status: 503 });

  const { id } = await context.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "invalid override id" }, { status: 400 });
  }

  const approved = await approveOverride(db, id);
  if (!approved) {
    return NextResponse.json({ error: "override not found or already approved" }, { status: 404 });
  }
  // Corrections are visible immediately; the public pages otherwise use ISR.
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, approvedAt: approved.approvedAt?.toISOString() ?? null });
}
