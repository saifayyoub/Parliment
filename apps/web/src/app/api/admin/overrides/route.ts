import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { isOverrideEntity, isOverrideField, validateOverrideValue } from "@/data/override-fields";
import { createOverride, entityExists, listOverrides } from "@/data/override-store";
import { isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = getDb();
  if (!db) return NextResponse.json({ error: "database unavailable" }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const entityParam = params.get("entity");
  const entityId = params.get("entityId")?.trim() ?? "";
  if (entityParam && !isOverrideEntity(entityParam)) {
    return NextResponse.json({ error: "unknown entity" }, { status: 400 });
  }
  const entity = entityParam && isOverrideEntity(entityParam) ? entityParam : undefined;
  if (entityId && !UUID.test(entityId)) {
    return NextResponse.json({ error: "invalid entity id" }, { status: 400 });
  }

  const items = await listOverrides(db, {
    entity,
    entityId: entityId || undefined,
  });
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = getDb();
  if (!db) return NextResponse.json({ error: "database unavailable" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });

  const { entityTable, entityId, field } = body;
  if (!isOverrideEntity(entityTable)) {
    return NextResponse.json({ error: "unknown entity" }, { status: 400 });
  }
  if (typeof entityId !== "string" || !UUID.test(entityId)) {
    return NextResponse.json({ error: "invalid entity id" }, { status: 400 });
  }
  if (!isOverrideField(entityTable, field)) {
    return NextResponse.json({ error: "field is not allowed" }, { status: 400 });
  }

  const validated = validateOverrideValue(entityTable, field, body.value);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!reason || reason.length > 500) {
    return NextResponse.json({ error: "reason must be 1-500 characters" }, { status: 400 });
  }
  if (!(await entityExists(db, entityTable, entityId))) {
    return NextResponse.json({ error: "record not found" }, { status: 404 });
  }

  const row = await createOverride(db, {
    entity: entityTable,
    entityId,
    field,
    value: validated.value,
    reason,
    author: process.env.ADMIN_AUTHOR?.trim() || "admin",
  });
  return NextResponse.json(
    {
      override: {
        id: row.id,
        entityTable: row.entityTable,
        entityId: row.entityId,
        field: row.field,
        value: validated.value,
        reason: row.reason,
        author: row.author,
        createdAt: row.createdAt.toISOString(),
        approvedAt: null,
      },
    },
    { status: 201 },
  );
}
