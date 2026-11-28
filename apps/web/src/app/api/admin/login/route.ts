import { NextResponse } from "next/server";
import { attachAdminCookie } from "@/lib/admin-auth";
import { adminEnabled, checkAdminPassword } from "@/lib/admin-auth-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!adminEnabled()) {
    return NextResponse.json({ error: "ADMIN_PASSWORD is not configured" }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  if (!body || typeof body.password !== "string" || !checkAdminPassword(body.password)) {
    return NextResponse.json({ error: "invalid password" }, { status: 401 });
  }
  return attachAdminCookie(NextResponse.json({ ok: true }));
}
