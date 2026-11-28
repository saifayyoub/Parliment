import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isOverrideEntity,
  isOverrideField,
  OVERRIDABLE_FIELDS,
  validateOverrideValue,
} from "../src/data/override-fields.ts";

test("only the four declared entities and allowlisted fields are accepted", () => {
  assert.equal(isOverrideEntity("sittings"), true);
  assert.equal(isOverrideEntity("questions"), true);
  assert.equal(isOverrideEntity("gazette_issues"), true);
  assert.equal(isOverrideEntity("documents"), false);
  assert.equal(isOverrideEntity(null), false);
  assert.equal(isOverrideField("sittings", "titleAr"), true);
  assert.equal(isOverrideField("sittings", "sourceUrl"), false);
  assert.equal(isOverrideField("sittings", "id"), false);
  assert.equal(isOverrideField("gazette_issues", "issueNumber"), true);
});

test("provenance fields can never be overridden", () => {
  for (const fields of Object.values(OVERRIDABLE_FIELDS)) {
    for (const forbidden of ["sourceUrl", "sourceFetchedAt", "raw_sha256", "id"]) {
      assert.equal(Object.hasOwn(fields, forbidden), false);
    }
  }
});

test("numeric corrections accept integers and numeric form strings", () => {
  assert.deepEqual(validateOverrideValue("sittings", "officialNumber", "1597"), {
    ok: true,
    value: 1597,
  });
  assert.deepEqual(validateOverrideValue("gazette_issues", "issueNumber", 212), {
    ok: true,
    value: 212,
  });
  assert.equal(validateOverrideValue("sittings", "officialNumber", -1).ok, false);
  assert.equal(validateOverrideValue("sittings", "officialNumber", 1.5).ok, false);
  assert.equal(validateOverrideValue("sittings", "officialNumber", "abc").ok, false);
});

test("dates must be real calendar dates in YYYY-MM-DD form", () => {
  assert.deepEqual(validateOverrideValue("sittings", "sittingDate", "2026-11-23"), {
    ok: true,
    value: "2026-11-23",
  });
  assert.equal(validateOverrideValue("sittings", "sittingDate", "2026-02-30").ok, false);
  assert.equal(validateOverrideValue("sittings", "sittingDate", "23/11/2026").ok, false);
});

test("null is allowed only on nullable fields and means unpublished", () => {
  assert.deepEqual(validateOverrideValue("sittings", "voteResult", null), {
    ok: true,
    value: null,
  });
  assert.deepEqual(validateOverrideValue("gazette_issues", "issueNumber", null), {
    ok: false,
    error: "field 'issueNumber' cannot be null",
  });
});

test("text corrections are trimmed, bounded and non-empty", () => {
  assert.deepEqual(validateOverrideValue("sittings", "titleAr", "  جلسة صحيحة  "), {
    ok: true,
    value: "جلسة صحيحة",
  });
  assert.equal(validateOverrideValue("sittings", "titleAr", "   ").ok, false);
  assert.equal(validateOverrideValue("sittings", "titleAr", 42).ok, false);
  assert.equal(
    validateOverrideValue("sittings", "titleAr", "x".repeat(2001)).ok,
    false,
  );
  assert.equal(
    validateOverrideValue("sittings", "titleAr", "x".repeat(2000)).ok,
    true,
  );
});

test("unknown fields are rejected even on a known entity", () => {
  assert.equal(validateOverrideValue("questions", "agendaTextAr", "test").ok, false);
});
