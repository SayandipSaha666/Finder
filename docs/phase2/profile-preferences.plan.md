# Phase 2 — Candidate profile and preferences plan

**Status:** implementation plan; no Phase 2 acceptance gate is complete merely because it appears here.  
**Scope:** PRD Phase 2 (`PRD.md:263-310,864-871,896-908`); the older `docs/implementation.md` is historical context, not verification of the current checkout. No recommendations, dashboard beyond the profile page, auto-apply, or live scraping.

## Baseline and prerequisites

- Preserve existing uncommitted changes. At planning time the API suite has 5 passes and one failure: the invalid-job-URL test receives 404 for a nonexistent run before URL validation. Fix or explicitly track this independently; never weaken its assertion.
- `apps/api/src/lib/prisma.ts` supplies a no-op client, so an API health success does not prove PostgreSQL persistence. `apps/api/prisma/schema.prisma` contains `SearchPreference` arrays but no complete candidate profile or role/skill/organization records. Existing `/api/internal/profile` is a partial preference projection; `apps/web` has not been implemented.
- Before modifying code, config, or tests: refresh a stale GitNexus index, run impact on affected symbols (resolve UNKNOWN with source search), query/reflect Graphify, and inspect current source. After each change set update Graphify and save verified findings. Run a fresh-context review of code changes.
- Choose an isolated disposable PostgreSQL test database; never run destructive resets against the configured personal database. Inspect existing preference rows and migration drift before drafting a non-destructive backfill. Applying a **new Phase 2 migration** to any database requires target-specific approval. No browser may receive the Hermes service token; decide a safe local browser authentication/session boundary before wiring the UI.

## User journeys and ordered TDD slices

For each slice: write and run a focused behavior test to produce valid RED; implement the smallest change for GREEN; rerun that exact test and related regressions; record commands/results. No checkpoint commits without an explicit user request.

| Order | User journey / testable guarantee (RED) | Minimum implementation (GREEN) | Gate |
| --- | --- | --- | --- |
| 1. Persistence foundation | A saved preference survives a new Prisma client/process; transaction failure leaves no partial record; health reflects a real database outage. Test only against isolated PostgreSQL. | Replace production no-op Prisma client with generated client; inject test doubles for unit tests. Verify existing jobs/discovery repository calls still work. | Real read/write and restart evidence; no writes to the personal database. |
| 2. Profile model | A single active profile retains scalar fields, ordered roles/organizations, skills with type and optional proficiency, locations/employment/work modes, optional keywords, and timestamps; edit/delete persists after reconnect. Existing preference rows are preserved or explicitly migrated. | Review relational schema and create a reviewed, non-destructive migration/backfill plan; apply only after separate approval. Make profile identity deterministic and writes atomic. | Migration status, legacy-data reconciliation, round-trip and rollback/failure tests. |
| 3. API contract | GET returns an explicit empty state or full active profile; PUT saves valid scalar and child data atomically; child create/edit/delete behavior, duplicate names, ordering, blank names, invalid years/priority/enum and unauthorized requests have documented outcomes. Invalid requests leave stored data unchanged. | Zod boundary schemas, DTOs, repository, service, controller and `GET`/`PUT /api/profile` and `/api/profile/preferences` routes. Keep `/api/internal/profile` compatible as a projection of the same authoritative data, not a second store. | HTTP + isolated-DB tests, no browser token exposure. |
| 4. Profile page | As the single user, I can see empty/loading/error states, edit all fields, explicitly Save, keep an unsent draft after failed save, and see last-updated time. | Bootstrap only the profile web slice after selecting browser auth/session; use the existing API contract and typed hooks. | Component tests plus browser/auth review; no unrelated dashboard pages. |
| 5. End-to-end acceptance | Enter full profile, save, reload, edit/delete child records, restart API, then retrieve the same active profile via JSON and verify database state. | Address behavior revealed by the E2E test only. | API suite + coverage (target ≥80% of new code), typecheck, lint, build, formatter if configured, browser E2E and focused security review. |

## Evidence ledger

| Slice | Target | RED output | GREEN output | Database / browser evidence | Remaining gap |
| --- | --- | --- | --- | --- | --- |
| 1 Persistence | `apps/api/tests/` isolated DB integration | Pending | Pending | Pending | Real client and test DB |
| 2 Model | profile repository integration | Pending | Pending | Pending | Migration review and approval |
| 3 Contract | profile HTTP integration | Pending | Pending | Pending | Auth and API decisions |
| 4 Page | component tests | Pending | Pending | Pending | Browser auth decision |
| 5 Acceptance | browser E2E + API regressions | Pending | Pending | Pending | All prior gates |

**Definition of done:** the user can manually enter/update the complete active profile; data survives a restart and is returned as structured JSON (`PRD.md:906-908`). Do not call Phase 2 done until these tests and evidence pass. Record skipped gates rather than marking them complete.
