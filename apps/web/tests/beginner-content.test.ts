import assert from "node:assert/strict";
import { test } from "node:test";
import {
  approvalLawExplanation,
  billExplanations,
  findBillExplanation,
} from "../src/content/bill-explanations.ts";
import { glossary, lawPath, labelDecoder, officialSources } from "../src/content/guide.ts";

test("beginner explanations keep unique keys and a single match strategy", () => {
  const keys = new Set<string>();
  for (const entry of billExplanations) {
    assert.ok(!keys.has(entry.key), `duplicate explanation key: ${entry.key}`);
    keys.add(entry.key);
    assert.ok(
      (entry.numbers?.length ?? 0) > 0 || (entry.titleIncludes?.length ?? 0) > 0,
      `explanation ${entry.key} has no matcher`,
    );
    assert.ok(entry.summary.trim().length > 0, `explanation ${entry.key} has no summary`);
    assert.ok(entry.whatItChanges.trim().length > 0, `explanation ${entry.key} has no body`);
  }
});

test("bill numbers match regardless of leading zeros and Arabic-Indic digits", () => {
  const byPlain = findBillExplanation({ billNumberAr: "60.26", titleAr: null });
  const byPadded = findBillExplanation({ billNumberAr: "060.26", titleAr: null });
  const byArabicIndic = findBillExplanation({ billNumberAr: "٦٠.٢٦", titleAr: null });

  assert.equal(byPlain?.key, "finance-2027");
  assert.equal(byPadded?.key, "finance-2027");
  assert.equal(byArabicIndic?.key, "finance-2027");
});

test("approval laws fall back to the generic explainer, unknown texts get none", () => {
  const approval = findBillExplanation({
    billNumberAr: "999.99",
    titleAr:
      "مشروع قانون رقم 999.99 الموافق بموجبه على اتفاقية بين حكومة المملكة المغربية وحكومة جمهورية مثال",
  });
  assert.equal(approval?.key, approvalLawExplanation.key);

  const unknown = findBillExplanation({
    billNumberAr: "998.99",
    titleAr: "مشروع قانون رقم 998.99 يتعلق بموضوع لم نشرحه بعد",
  });
  assert.equal(unknown, null);
});

test("every explanation is reachable from at least one official-shaped bill", () => {
  for (const entry of billExplanations) {
    const fromNumber = entry.numbers?.[0]
      ? findBillExplanation({ billNumberAr: entry.numbers[0], titleAr: null })
      : null;
    const fromTitle = entry.titleIncludes?.[0]
      ? findBillExplanation({ billNumberAr: null, titleAr: entry.titleIncludes[0] })
      : null;
    assert.equal(fromNumber?.key ?? fromTitle?.key, entry.key, `unreachable explanation: ${entry.key}`);
  }
});

test("guide content stays complete and links only official sources", () => {
  assert.ok(lawPath.length >= 8, "law path needs every stage of the route");
  assert.ok(glossary.length >= 20, "glossary is too thin for a beginner");
  assert.ok(labelDecoder.length >= 5, "label decoder must cover the observed stage labels");

  for (const source of officialSources) {
    const host = new URL(source.url).hostname;
    assert.ok(
      ["www.chambredesrepresentants.ma", "www.chambredesconseillers.ma", "www.sgg.gov.ma"].includes(
        host,
      ),
      `unexpected official source host: ${host}`,
    );
  }

  for (const entry of glossary) {
    assert.ok(entry.definition.trim().length > 0, `glossary term without definition: ${entry.term}`);
  }
});
