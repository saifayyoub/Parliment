# Handoff — Barlamane Hub

This file is the continuity brief for another agent or developer. It contains no secrets.
All credentials are process environment variables or Vercel dashboard settings only.

## 1. Current state

- **Public app:** https://parliment-apps.vercel.app (`/ar` is the default, `/fr` available).
- **Health:** `/api/health` → `ok: true`, `database: "connected"`, `loaded: true`,
  counts: 149 sittings, 2 questions, 1 gazette issue, 84 artifacts with storage URI.
- **Repository:** `saifayyoub/Parliment`, default branch `master`.
- **Last verified commit:** `ec70b4d` (deployments `Ready`).
- **Working tree:** clean at handoff time.
- **Docs:** `README.md`, `PROGRESS.md`, `DECISIONS.md`, `DATA_MODEL.md`, `SOURCES.md`.

Completed phases: reconnaissance fixtures, Next.js scaffold, Python offline ingest,
Neon/Blob controlled load, numeric search fix, admin & overrides.

## 2. Layout

```text
apps/web/
  src/app/[locale]/          Arabic/French routes, including /admin
  src/app/api/               /api/health and /api/admin/*
  src/components/            shared UI + admin-console.tsx
  src/data/                  repository.ts, demo-data.ts, types.ts,
                             override-fields.ts, override-store.ts
  src/db/                    schema.ts (Drizzle), client.ts (Neon HTTP)
  src/lib/                   admin-auth-core.ts, admin-auth.ts
  drizzle/                   applied migration 0000_*.sql
  messages/                  ar.json, fr.json
  tests/                     native Node tests (no test framework dependency)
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
- **Neon:** org `org-summer-cake-13224688`, project `cool-scene-62264594`,
  branch `barlamane-hub-phase1` / `br-lively-brook-baq496f0`.
- **Vercel Blob:** store `parliment`, id `store_b05nq0YMNHUuzVI3`, private, region `cdg1`.

## 4. Environment variables (names only)

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Vercel Production + local process | Pooled Neon URL used by the Next app |
| `DATABASE_URL_UNPOOLED` | process only | Drizzle migrations and Python ingest writer |
| `BLOB_READ_WRITE_TOKEN` | process only (external ingest) | Upload raw official artifacts |
| `ADMIN_PASSWORD` | Vercel Production, sensitive | Enables `/[locale]/admin` and `/api/admin/*` |
| `ADMIN_AUTHOR` | optional | Author label on overrides (defaults to `admin`) |
| `NEXT_PUBLIC_SITE_URL` | optional | Canonical URL / sitemap |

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

## 6. Admin & overrides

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

## 7. Hard constraints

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

## 8. Deferred / suggested next phases

1. **Live polite ingest** with robots checks, sequential fetch and scheduling; keep the
   offline fixture path intact for tests.
2. **PDF/OCR extraction improvements** for fields currently `null`, with confidence and
   `needs_review` flags.
3. **More record types/pages** (committees, bills, reports, activity reports) following the
   existing `DATA_MODEL.md` and repository/provenance pattern.
4. **UX**: filters, pagination, better French translations of Arabic-only text.
5. **Admin v2**: per-user accounts, revoke/expiry, "source says / corrected to" diff display.
6. **Meilisearch** only if Postgres FTS becomes insufficient (requires approval first).

## 9. Quick sanity check for the next agent

1. `git status --short` → empty; `git log -1 --oneline` → `ec70b4d` or later.
2. `pnpm typecheck && pnpm lint && pnpm test && pnpm build` → all pass.
3. GET `https://parliment-apps.vercel.app/api/health` → `loaded: true` with counts above.
4. GET `/ar/search?q=1597` → 1 result (question 1597).
5. GET `/ar/admin` → login form; unauthenticated `/api/admin/overrides` → 401.
6. `next dev` may auto-generate `apps/web/AGENTS.md`; it is expected and committed.
