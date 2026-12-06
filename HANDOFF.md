# Handoff — Barlamane Hub

This file is the continuity brief for another agent or developer. It contains no secrets.
All credentials are process environment variables or Vercel dashboard settings only.

## 1. Current state

- **Public app:** https://parliment-apps.vercel.app (`/ar` is the default, `/fr` available).
- **Health in production (unchanged):** `/api/health` → pre-Phase-8 build; Phase 7 counts are
  still `0` and `reportsTable` is `false` until the new build is deployed.
- **Health against the new Neon project (verified locally 2026-12-06):** `ok: true`,
  `database: "connected"`, `loaded: true`, `reportsTable: true`, counts 149 sittings,
  2 questions, 1 gazette issue, **32 bills**, **9 billDocuments**, **96 reports**, and
  `artifactsWithStorage: 0` (the DB-only load has not uploaded Blob copies yet).
- **Repository:** `saifayyoub/Parliment`, default branch `master`.
- **Last verified production commit:** `ec70b4d` (deployments `Ready`).
- **Local workspace:** **not a git repository** (imported from a GitHub ZIP), and `git` is
  unavailable. Node 26.14.0 and pnpm 11.24.0 are installed only in the portable temp toolchain
  (`C:\Users\HASNAOUI\AppData\Local\Temp\opencode`), not in the repo. Phase 7/8 changes are
  uncommitted; do not assume the local tree matches `master`.
- **Docs:** `README.md`, `PROGRESS.md`, `DECISIONS.md`, `DATA_MODEL.md`, `SOURCES.md`.

Completed phases: reconnaissance fixtures, Next.js scaffold, Python offline ingest,
Neon/Blob controlled load, numeric search fix, admin & overrides, opt-in live polite ingest
(Phase 5; implemented and offline-tested, not run live), bills/committee/activity-report
ingest + storage (Phase 7; dry run and **DB-only load into the new Neon project on
2026-12-06**), and bills/reports web UI (Phase 8; local typecheck/lint/test/build and browser
smoke checks pass, not deployed).

**Important 2026-12-06 change:** the Neon project documented in earlier handoffs
(`cool-scene-62264594`, org `org-summer-cake-13224688`) is **not visible** from the account
currently used (`ibnsellaou.achraf.mohamed@gmail.com`, org `org-summer-darkness-66448221`).
The Phase 7 schema and fixture load were therefore rebuilt in a new, initially empty project
`parlement` (`old-forest-06517385`). Production still points at the old database and must be
repointed to the new `DATABASE_URL` when Vercel access is restored.

## 2. Layout

```text
apps/web/
  src/app/[locale]/          Arabic/French routes, including /admin
  src/app/api/               /api/health and /api/admin/*
  src/components/            shared UI + admin-console.tsx
  src/data/                  repository.ts, demo-data.ts, types.ts,
                             override-fields.ts, override-store.ts
  src/db/                    schema.ts (Drizzle, includes reports), client.ts (Neon HTTP)
  src/lib/                   admin-auth-core.ts, admin-auth.ts
  drizzle/                   0000_*.sql and 0001_reports.sql (both applied 2026-12-06)
  messages/                  ar.json, fr.json
  tests/                     native Node tests for auth, overrides and Phase 7 fixtures
services/ingest/             Python 3.12 offline ingest CLI + unittest suite
  tests/fixtures/            verbatim official HTML/PDF captures + .meta.json
research/                    polite Phase 0 capture/analysis helpers
```

## 3. External resources (identifiers only — no credentials here)

- **GitHub:** `https://github.com/saifayyoub/Parliment`, branch `master`.
- **Vercel:** team `sinoocontact-9078`, team id `team_UDDzAtsRCzdSlWZ5F65YQfww`,
  project `parliment-apps`, project id `prj_8sBaRgDNkkMg02LIL63cbRYyOGdl`,
  production domain `parliment-apps.vercel.app`.
  **Root Directory must remain `apps/web`** (otherwise `NEXT_NO_VERSION`).
- **Neon (active, 2026-12-06):** org `org-summer-darkness-66448221` (personal org of
  `ibnsellaou.achraf.mohamed@gmail.com`), project `parlement`, project id
  `old-forest-06517385`, branch `production` / `br-muddy-tooth-bd2tfx8c`, database `neondb`,
  role `neondb_owner`, region AWS US East 2 (Ohio), Postgres 18. The direct host is
  `ep-cold-forest-bdgre0b0.c-8.us-east-2.aws.neon.tech` (unpooled). No password is stored here.
- **Neon (legacy, inaccessible):** org `org-summer-cake-13224688`, project
  `cool-scene-62264594`, branch `barlamane-hub-phase1` / `br-lively-brook-baq496f0`. Do not
  assume it still exists or that the current account can open it.
- **Vercel Blob:** legacy store `parliment`, id `store_b05nq0YMNHUuzVI3`, private, region
  `cdg1`. The read-write token is not available on this machine; `artifactsWithStorage` is
  therefore `0` after the DB-only load. A later Blob run must backfill `raw_artifacts.storage_uri`.
- **Vercel access:** the embedded browser is logged out. Its login page does not hydrate the
  form (the Next.js segment stays `hidden`; the UA contains `OpenCode/… Electron/…`), so the
  embedded browser cannot complete the login. Use a personal access token or the CLI device
  flow approved from the user's normal browser, then update the production env var and deploy.
  Do not paste the token into the repo or a file.

## 4. Environment variables (names only)

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Vercel Production + local process | Pooled Neon URL used by the Next app |
| `DATABASE_URL_UNPOOLED` | process only | Drizzle migrations and Python ingest writer |
| `BLOB_READ_WRITE_TOKEN` | process only (external ingest) | Upload raw official artifacts |
| `ADMIN_PASSWORD` | Vercel Production, sensitive | Enables `/[locale]/admin` and `/api/admin/*` |
| `ADMIN_AUTHOR` | optional | Author label on overrides (defaults to `admin`) |
| `NEXT_PUBLIC_SITE_URL` | optional | Canonical URL / sitemap |

`DATABASE_URL` in Vercel Production still targets the legacy Neon project. The local
2026-12-06 validation used the new unpooled URL exported only in the process environment.
Update Vercel `DATABASE_URL` to the new **pooled** URL before deploying the Phase 8 build, or
the deployed app will keep reading the old database.

`ADMIN_PASSWORD` was supplied by the user and configured in Vercel; its value is deliberately
absent from this repo. Do not create `.env.local` or any secret file.

## 5. Commands

```bash
# web
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build

# ingest (from services/ingest; no network needed for default dry run)
python -m unittest discover -s tests -v
python -m barlamane_ingest --out <path-outside-repo>/dry-run.json

# with credentials exported in the shell only
python -m barlamane_ingest --with-blob --with-db --out <path-outside-repo>/load-report.json
python -m barlamane_ingest --verify-db
```

## 6. Phase 7 migration + load (done in the new Neon project, 2026-12-06)

The new empty project `parlement` received both migrations through `pnpm db:migrate`
(`0000_*` + `0001_reports`):

- `__drizzle_migrations` has two entries; `reports` and all Phase 1–7 tables exist.
- The ingest ran with the normal fixture pipeline but a dry-run artifact store (no Blob token
  was available). The CLI guard `--with-db requires --with-blob` was not bypassed through the
  CLI: a one-off script outside the repo called `run_fixture_ingest` + `PostgresWriter` with
  `DryRunArtifactStore`. No repo code was changed for this.
- Load result (`--verify-db`): 84 raw_artifacts, 149 sittings, 254 documents,
  149 sitting_documents, 2 questions, 1 gazette_issue, **32 bills**, **9 bill_documents**,
  **96 reports** (2 committee + 94 activity), 1340 source_assertions.
- `reports.bill_id` is set for 1 committee report (representants 60.26 → the representants
  bill); there are **0 cross-chamber links**. Other reports keep `bill_id = null`.
- `raw_artifacts.storage_uri` is `NULL` for all 84 rows, so `/api/health` reports
  `artifactsWithStorage: 0`. This is the only deliberate gap of the DB-only load.

Local verification with the new `DATABASE_URL` (unpooled, process env only):

- `/api/health` → `ok: true`, `database: "connected"`, `loaded: true`, `reportsTable: true`,
  149/2/1/32/9/96, `artifactsWithStorage: 0`.
- `/ar|fr/bills`, `/ar|fr/reports` → 200; `/ar/search?q=40.26`, `/ar/search?q=60.26`
  (2 bills + 1 report), `/ar/search?q=الأرصاد` → expected records.
- Bill and report detail pages → 200. Committee report `030aa767…` links to the
  representants bill `12d71c1e…` (same chamber, number 60.26), not to the conseillers bill.

Still pending:

1. Log in to Vercel (team `sinoocontact-9078`), update Production `DATABASE_URL` to the new
   project's pooled URL, and deploy the Phase 8 build. Production still serves the old build
   against the legacy database.
2. Obtain/create a Blob read-write token, then backfill raw artifacts and storage URIs:
   `python -m barlamane_ingest --with-blob --with-db --out <temp>/phase7-load.json` followed by
   `python -m barlamane_ingest --verify-db`. The writer upserts `raw_artifacts` on `sha256`
   and updates `storage_uri`, so bills/reports rows are not duplicated.

With `DATABASE_URL` absent the UI still renders the captured Phase 7 fixtures (and reports fall
back when the table is missing); with a connected but empty database `/bills` shows its empty
state. The production deployment is the only step that will make the verified new data public.

## 7. Admin & overrides

- Console: `/ar/admin`, `/fr/admin` (noindex). Login sets a signed httpOnly 7-day cookie.
- Routes: `POST /api/admin/login`, `POST /api/admin/logout`,
  `GET /api/admin/records`, `GET|POST /api/admin/overrides`,
  `POST /api/admin/overrides/[id]/approve`.
- Corrections are **additive**: pending row → approval → latest approved value applied on reads.
  No in-place edit, no revoke in v1. Restoring a value means approving a newer override.
- Allowlisted fields only. `source_url`, `source_fetched_at`, `raw_sha256` and IDs cannot be
  corrected. `null` means unpublished and still renders `غير منشور / non publié`.
- Approval calls `revalidatePath("/", "layout")` so public pages update immediately.
- Two additive verification overrides remain in history for sitting 17 (`voteResult`);
  the later approved row restores `null`, so the public value is unchanged.

## 8. Hard constraints

- Arabic-first RTL, French via `next-intl`; server components/ISR on Vercel.
- Every data page shows the observed official source URL and fetch date.
- The original PDF is authoritative; never fabricate values.
- Store only observed URLs. Never construct PDF/sitting URLs from IDs or filenames.
- Respect robots and rate limits: `chambredesrepresentants.ma` ≥1.5 s,
  `chambredesconseillers.ma` ≥10.5 s, sequential fetches; avoid `/search/`, `/admin/`, `/user/*`.
- Admin corrections must stay additive; never overwrite source rows.
- No `.env*` or secret file in the repository; credentials only as process env vars.
- Ask before paid services, new domains or new dependencies.
- Write a short plan before each phase and a summary after; commit small meaningful steps.

## 9. Deferred / suggested next phases

1. **Deploy the Phase 8 UI to the new Neon database.** The migration/load and local DB-backed
   verification are done; production still serves the old build against the legacy database.
   Log in to Vercel, update `DATABASE_URL` to the new pooled URL, then release and verify
   `/api/health`, the four list pages, a bill detail and a report→bill detail.
2. **Backfill Blob storage** once `BLOB_READ_WRITE_TOKEN` is available. Re-run the ingest with
   `--with-blob --with-db`, confirm `artifactsWithStorage` returns to 84, and spot-check a raw
   artifact URL. The DB-only load already has every record and source URL.
3. **Live polite ingest** with robots checks, sequential fetch and scheduling; keep the
   offline fixture path intact for tests. The implementation now exists in
   `services/ingest/barlamane_ingest/live.py` and is reached with `--live --live-cache ...`;
   it has not yet been run against the official sites.
4. **PDF/OCR extraction improvements** for fields currently `null`, with confidence and
   `needs_review` flags.
5. **UX**: filters, pagination, better French translations of Arabic-only text.
6. **Admin v2**: per-user accounts, revoke/expiry, "source says / corrected to" diff display.
7. **Meilisearch** only if Postgres FTS becomes insufficient (requires approval first).

## 10. Quick sanity check for the next agent

1. Check whether this copy has `.git`. If not, compare files against
   `saifayyoub/Parliment`; do not assume `git status` works here.
2. From `services/ingest`: `python -m unittest discover -s tests -v` → **42 tests OK**.
3. From `services/ingest`: `python -m barlamane_ingest --out <temp>/dry-run.json` → 84
   artifacts, 149 sittings, 2 questions, 1 gazette issue, **32 bills**, **96 reports**.
4. With the portable temp Node/pnpm on `PATH`: `pnpm typecheck && pnpm lint && pnpm test &&
   pnpm build` → all pass; `pnpm test` now runs **18 tests**.
5. Start the app without `DATABASE_URL`; `/ar/bills`, `/ar/reports` and their demo detail pages
   render captured Phase 7 fixtures with a visible sample-data notice.
6. Start the app with `DATABASE_URL` set to the new Neon project; `/api/health` must report
   `database: "connected"`, `reportsTable: true`, 32/9/96, `artifactsWithStorage: 0`.
7. GET `https://parliment-apps.vercel.app/api/health` → still the pre-Phase-8 build
   (`reportsTable: false`) until the new build and env var are deployed.
8. GET `/ar/search?q=1597` → 1 result (question 1597).
9. GET `/ar/admin` → login form; unauthenticated `/api/admin/overrides` → 401.
10. `next dev` may auto-generate `apps/web/AGENTS.md`; it is expected and committed.
