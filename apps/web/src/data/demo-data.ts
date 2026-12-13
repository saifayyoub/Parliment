import {
  snapshotBills,
  snapshotGazetteIssues,
  snapshotQuestions,
  snapshotReports,
  snapshotSittings,
} from "./snapshot-data";

// Phase 7 fixture exports. The source records live in `snapshot-data.ts`, generated
// from the captured dry-run; every source URL and verification date is preserved.
// The database remains authoritative whenever the corresponding tables are populated.
export const demoSittings = snapshotSittings;
export const demoQuestions = snapshotQuestions;
export const demoBills = snapshotBills;
export const demoReports = snapshotReports;
export const demoGazetteIssues = snapshotGazetteIssues;
