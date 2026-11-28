import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { gazetteIssues, overrides, questions, sittings } from "@/db/schema";
import {
  fieldsForEntity,
  isOverrideEntity,
  validateOverrideValue,
  type OverrideEntity,
  type OverrideValue,
} from "./override-fields";

const ENTITY_TABLES = {
  sittings,
  questions,
  gazette_issues: gazetteIssues,
} as const;

export function entityTableFor(entity: OverrideEntity) {
  return ENTITY_TABLES[entity];
}

export type ApprovedOverrideMap = Map<string, Record<string, OverrideValue>>;

/**
 * Loads the latest approved correction per entity/field. Pending rows are
 * ignored, and ordering by approval time makes the newest decision win.
 */
export async function loadApprovedOverrides(
  db: Database,
  entity: OverrideEntity,
  ids: string[],
): Promise<ApprovedOverrideMap> {
  const map: ApprovedOverrideMap = new Map();
  if (ids.length === 0) return map;

  const rows = await db
    .select({
      entityId: overrides.entityId,
      field: overrides.field,
      valueJson: overrides.valueJson,
    })
    .from(overrides)
    .where(
      and(
        eq(overrides.entityTable, entity),
        inArray(overrides.entityId, ids),
        isNotNull(overrides.approvedAt),
      ),
    )
    .orderBy(desc(overrides.approvedAt), desc(overrides.createdAt), desc(overrides.id));

  for (const row of rows) {
    const validated = validateOverrideValue(entity, row.field, row.valueJson ?? null);
    if (!validated.ok) continue;
    const bucket = map.get(row.entityId) ?? {};
    if (!Object.hasOwn(bucket, row.field)) bucket[row.field] = validated.value;
    map.set(row.entityId, bucket);
  }
  return map;
}

/**
 * Applies approved corrections to a read model. The record is copied, so the
 * original source row and its provenance fields are never modified.
 */
export function applyApprovedOverrides<T extends object>(
  entity: OverrideEntity,
  id: string,
  record: T,
  map: ApprovedOverrideMap,
): T {
  const values = map.get(id);
  if (!values) return record;
  const next = { ...record } as Record<string, unknown>;
  for (const field of Object.keys(fieldsForEntity(entity))) {
    if (!Object.hasOwn(values, field)) continue;
    const validated = validateOverrideValue(entity, field, values[field]);
    if (validated.ok) next[field] = validated.value;
  }
  return next as T;
}

export type AdminRecordHit = {
  id: string;
  label: string;
  officialNumber: number | null;
  sourceUrl: string;
};

/** Finds record IDs by official number or observed text for the admin form. */
export async function lookupRecords(
  db: Database,
  entity: OverrideEntity,
  query: string,
): Promise<AdminRecordHit[]> {
  const needle = query.trim();
  if (!needle) return [];
  const like = `%${needle}%`;
  const table = entityTableFor(entity);

  const number =
    entity === "sittings"
      ? sittings.officialNumber
      : entity === "questions"
        ? questions.officialNumber
        : gazetteIssues.issueNumber;
  const label =
    entity === "sittings"
      ? sittings.titleAr
      : entity === "questions"
        ? questions.subjectAr
        : gazetteIssues.indexTextAr;

  const conditions = [sql`${number}::text = ${needle}`, sql`${label} ILIKE ${like}`];
  if (entity === "sittings") {
    conditions.push(sql`coalesce(${sittings.agendaTextAr}, '') ILIKE ${like}`);
  }
  if (entity === "questions") {
    conditions.push(sql`coalesce(${questions.bodyAr}, '') ILIKE ${like}`);
  }

  const rows = await db
    .select({ id: table.id, label, officialNumber: number, sourceUrl: table.sourceUrl })
    .from(table)
    .where(or(...conditions))
    .limit(10);

  return rows.map((row) => ({
    id: row.id,
    label: row.label ?? row.officialNumber?.toString() ?? row.id,
    officialNumber: row.officialNumber,
    sourceUrl: row.sourceUrl,
  }));
}

/** Makes corrected values searchable even when the source text is unchanged. */
export async function approvedOverrideIdsForQuery(
  db: Database,
  query: string,
): Promise<Record<OverrideEntity, string[]>> {
  const result: Record<OverrideEntity, string[]> = {
    sittings: [],
    questions: [],
    gazette_issues: [],
  };
  const needle = query.trim();
  if (!needle) return result;

  const rows = await db
    .select({ entityTable: overrides.entityTable, entityId: overrides.entityId })
    .from(overrides)
    .where(
      and(
        isNotNull(overrides.approvedAt),
        sql`${overrides.valueJson}::text ILIKE ${`%${needle}%`}`,
      ),
    )
    .limit(50);

  for (const row of rows) {
    if (!isOverrideEntity(row.entityTable)) continue;
    const ids = result[row.entityTable];
    if (!ids.includes(row.entityId)) ids.push(row.entityId);
  }
  return result;
}

export async function entityExists(
  db: Database,
  entity: OverrideEntity,
  id: string,
): Promise<boolean> {
  const table = entityTableFor(entity);
  const rows = await db.select({ id: table.id }).from(table).where(eq(table.id, id)).limit(1);
  return rows.length > 0;
}

export async function createOverride(
  db: Database,
  input: {
    entity: OverrideEntity;
    entityId: string;
    field: string;
    value: OverrideValue;
    reason: string;
    author: string;
  },
) {
  const [row] = await db
    .insert(overrides)
    .values({
      entityTable: input.entity,
      entityId: input.entityId,
      field: input.field,
      valueJson: input.value,
      reason: input.reason,
      author: input.author,
    })
    .returning();
  return row;
}

/** Approves a pending override; re-approval is a no-op. There is no revoke in v1. */
export async function approveOverride(db: Database, id: string) {
  const [row] = await db
    .update(overrides)
    .set({ approvedAt: new Date() })
    .where(and(eq(overrides.id, id), isNull(overrides.approvedAt)))
    .returning();
  return row ?? null;
}

export async function listOverrides(
  db: Database,
  filters: { entity?: OverrideEntity; entityId?: string } = {},
) {
  const conditions = [sql`true`];
  if (filters.entity) conditions.push(eq(overrides.entityTable, filters.entity));
  if (filters.entityId) conditions.push(eq(overrides.entityId, filters.entityId));

  const rows = await db
    .select()
    .from(overrides)
    .where(and(...conditions))
    .orderBy(desc(overrides.createdAt))
    .limit(50);

  return rows.map((row) => ({
    id: row.id,
    entityTable: row.entityTable,
    entityId: row.entityId,
    field: row.field,
    value: (row.valueJson ?? null) as OverrideValue,
    reason: row.reason,
    author: row.author,
    createdAt: row.createdAt.toISOString(),
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
  }));
}
