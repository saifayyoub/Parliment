import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const SEARCH_TYPES = ["sitting", "question", "gazette", "bill", "report"] as const;

function messages(locale: "ar" | "fr") {
  const url = new URL(`../messages/${locale}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as {
    search: { placeholder: string; types: Record<string, string> };
  };
}

for (const locale of ["ar", "fr"] as const) {
  test(`${locale} search labels cover every searchable record type`, () => {
    const { search } = messages(locale);
    for (const type of SEARCH_TYPES) {
      const label = search.types[type];
      assert.equal(typeof label, "string", `missing search.types.${type} in ${locale}`);
      assert.ok(label.trim().length > 0, `empty search.types.${type} in ${locale}`);
    }
    assert.ok(search.placeholder.trim().length > 0);
  });
}
