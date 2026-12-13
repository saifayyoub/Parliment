import assert from "node:assert/strict";
import { test } from "node:test";
import {
  snapshotBills as demoBills,
  snapshotGazetteIssues as demoGazetteIssues,
  snapshotQuestions as demoQuestions,
  snapshotReports as demoReports,
  snapshotSittings as demoSittings,
} from "../src/data/snapshot-data.ts";

const OFFICIAL_HOSTS = new Set([
  "chambredesrepresentants.ma",
  "www.chambredesrepresentants.ma",
  "chambredesconseillers.ma",
  "www.chambredesconseillers.ma",
]);

function assertOfficialSource(url: string) {
  const parsed = new URL(url);
  assert.ok(OFFICIAL_HOSTS.has(parsed.hostname), `unexpected source host: ${parsed.hostname}`);
}

test("phase 7 demo records keep observed provenance", () => {
  for (const bill of demoBills) {
    assertOfficialSource(bill.sourceUrl);
    assert.ok(!Number.isNaN(Date.parse(bill.fetchedAt)));
    for (const document of bill.documents) {
      assertOfficialSource(document.sourceUrl);
    }
  }

  for (const report of demoReports) {
    assertOfficialSource(report.sourceUrl);
    assert.ok(!Number.isNaN(Date.parse(report.fetchedAt)));
    if (report.document) assertOfficialSource(report.document.sourceUrl);
  }
});

test("phase 7 snapshot keeps the full captured record counts", () => {
  assert.equal(demoSittings.length, 149);
  assert.equal(demoQuestions.length, 2);
  assert.equal(demoBills.length, 32);
  assert.equal(demoReports.length, 96);
  assert.equal(demoGazetteIssues.length, 1);
});

test("phase 7 demo ids are unique", () => {
  assert.equal(new Set(demoBills.map((bill) => bill.id)).size, demoBills.length);
  assert.equal(new Set(demoReports.map((report) => report.id)).size, demoReports.length);
});

test("report links only point to demo bills with the observed number", () => {
  const billsById = new Map(demoBills.map((bill) => [bill.id, bill]));
  for (const report of demoReports) {
    if (!report.bill) continue;
    const bill = billsById.get(report.bill.id);
    assert.ok(bill, `unknown linked bill: ${report.bill.id}`);
    assert.equal(report.bill.billNumberAr, bill.billNumberAr);
  }
});

test("phase 7 demo data covers both chambers and report kinds", () => {
  assert.deepEqual(new Set(demoBills.map((bill) => bill.chamberCode)), new Set(["representants", "conseillers"]));
  assert.deepEqual(new Set(demoReports.map((report) => report.reportKind)), new Set(["committee", "activity"]));
  assert.ok(demoReports.some((report) => report.bill === null));
});
