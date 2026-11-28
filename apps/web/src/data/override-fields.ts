/**
 * Allowlist of fields that may be corrected through an override.
 *
 * Source provenance (`source_url`, `source_fetched_at`, `raw_sha256`) and primary
 * keys are deliberately absent: they are never corrected, only asserted from
 * the captured official source.
 */
export type OverrideValue = string | number | null;

export type FieldRule = {
  kind: "text" | "number" | "date";
  nullable: boolean;
  maxLength?: number;
};

export const OVERRIDABLE_FIELDS = {
  sittings: {
    officialNumber: { kind: "number", nullable: true },
    sittingDate: { kind: "date", nullable: true },
    titleAr: { kind: "text", nullable: true, maxLength: 2000 },
    titleFr: { kind: "text", nullable: true, maxLength: 2000 },
    agendaTextAr: { kind: "text", nullable: true, maxLength: 20000 },
    presidingOfficer: { kind: "text", nullable: true, maxLength: 500 },
    secretary: { kind: "text", nullable: true, maxLength: 500 },
    voteResult: { kind: "text", nullable: true, maxLength: 2000 },
  },
  questions: {
    officialNumber: { kind: "number", nullable: true },
    subjectAr: { kind: "text", nullable: true, maxLength: 2000 },
    bodyAr: { kind: "text", nullable: true, maxLength: 20000 },
    askedDate: { kind: "date", nullable: true },
    answerDate: { kind: "date", nullable: true },
    answerTextAr: { kind: "text", nullable: true, maxLength: 20000 },
    ministry: { kind: "text", nullable: true, maxLength: 500 },
  },
  gazette_issues: {
    issueNumber: { kind: "number", nullable: false },
    publishedDate: { kind: "date", nullable: true },
    indexTextAr: { kind: "text", nullable: true, maxLength: 20000 },
  },
} as const satisfies Record<string, Record<string, FieldRule>>;

export type OverrideEntity = keyof typeof OVERRIDABLE_FIELDS;

export function isOverrideEntity(value: unknown): value is OverrideEntity {
  return typeof value === "string" && Object.hasOwn(OVERRIDABLE_FIELDS, value);
}

export function fieldsForEntity(entity: OverrideEntity): Record<string, FieldRule> {
  return OVERRIDABLE_FIELDS[entity] as Record<string, FieldRule>;
}

export function isOverrideField(entity: OverrideEntity, field: unknown): field is string {
  return typeof field === "string" && Object.hasOwn(fieldsForEntity(entity), field);
}

export type ValidationResult =
  | { ok: true; value: OverrideValue }
  | { ok: false; error: string };

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validates and normalizes a submitted correction. Numeric strings from HTML
 * forms are accepted and converted to integers; null means "not published".
 */
export function validateOverrideValue(
  entity: OverrideEntity,
  field: string,
  value: unknown,
): ValidationResult {
  const rule = fieldsForEntity(entity)[field];
  if (!rule) return { ok: false, error: `field '${field}' is not allowed for ${entity}` };

  if (value === null) {
    return rule.nullable
      ? { ok: true, value: null }
      : { ok: false, error: `field '${field}' cannot be null` };
  }

  if (rule.kind === "number") {
    const numeric =
      typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value;
    if (typeof numeric !== "number" || !Number.isSafeInteger(numeric) || numeric < 0) {
      return { ok: false, error: `field '${field}' must be a non-negative integer` };
    }
    return { ok: true, value: numeric };
  }

  if (typeof value !== "string") {
    return { ok: false, error: `field '${field}' must be a string or null` };
  }
  const text = value.trim();
  if (!text) return { ok: false, error: `field '${field}' cannot be empty; use null instead` };
  if (rule.maxLength && text.length > rule.maxLength) {
    return { ok: false, error: `field '${field}' exceeds ${rule.maxLength} characters` };
  }
  if (rule.kind === "date" && !isDate(text)) {
    return { ok: false, error: `field '${field}' must be YYYY-MM-DD` };
  }
  return { ok: true, value: text };
}
