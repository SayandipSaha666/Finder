# Phase 1 — Job-platform discovery and PostgreSQL ingestion

**Status:** Proposed for user review; **not approved for implementation**.  
**Scope:** Fetch job openings from job-listing platforms, not a manually curated list of employer ATS board IDs; persist validated results in PostgreSQL.  
**Last researched:** 2026-12-04. External access policies, endpoints, quotas and licensing must be rechecked before connector deployment.

## 1. Product decision and outcome

A person chooses **supported job platforms** and records roles, locations, work modes, employment types and experience levels of interest. A scheduled discovery run checks those platforms through documented, permitted interfaces, normalizes available job details, and stores them in PostgreSQL. A read-only API can list/filter the stored results. Adding a bare website URL does **not** make an unknown site searchable: a supported source needs a connector that knows its API/feed/search, pagination, field mapping, permissions and error handling.

**Phase-one acceptance target:** two working platform connectors, **Remotive** and **Himalayas**, behind a common contract; one persisted configuration of enabled sources and search preferences; authenticated ingestion; a manual run and an independently scheduled run; a minimal read-only job query for verification. This replaces *employer IDs as a prerequisite*, not the PRD's longer-term feature set. Other sites are tracked as candidates, not claimed as supported.

No profile-based recommendation scores, dashboard, user accounts, applications, or employer-board discovery are part of this phase. `ats-boards.json`/`ats_discovery.py` may remain as a separate optional connector, but the platform path must work with that list empty.

## 2. Source feasibility and deployment gate

| Source from the requested list | First-phase decision | Evidence / condition |
| --- | --- | --- |
| Remotive | **Implement API adapter** | [Official API docs](https://github.com/remotive-com/remote-jobs-api) describe `GET https://remotive.com/api/remote-jobs`, `search` and `limit`; require link-back/attribution, describe 24-hour listing delay, advise at most ~4 polls/day, and warn against republishing to third-party boards. A personal private dashboard must still honor those rules. |
| Himalayas | **Implement API adapter** | [API documentation](https://himalayas.app/api) and [OpenAPI](https://himalayas.app/docs/openapi.json) document `GET /jobs/api/search`, filters and job detail fields. Honor attribution/application-link and redistribution restrictions; check current rate limits before deployment. |
| We Work Remotely | Candidate, **off by default** | A [public RSS feed](https://weworkremotely.com/remote-jobs.rss) exposes items and dates. Public accessibility alone does not establish permission to store/reuse the feed; verify policy and terms before enabling an RSS adapter. |
| Wellfound, FlexJobs, Remote.co | **Unsupported pending review** | No permitted, tested integration is established by this specification. Assess official API/feed, site terms and access requirements separately; no automated login, paywall or CAPTCHA workarounds. |
| LinkedIn | **No direct automated scraping** | The [LinkedIn User Agreement](https://www.linkedin.com/legal/user-agreement) restricts scraping and unauthorized bots. Consider only an expressly authorized API/data agreement; search results from a third-party search provider do not grant permission to scrape LinkedIn pages. |

**Launch gate per source:** document permitted use, source URL/endpoint, request budget, authentication, fields, attribution, retention, and a fixture-backed test. If unclear, leave `enabled: false` and report `unsupported` rather than guessing.

## 3. Search API, MCP and browser options

These are **discovery transports**, not a substitute for source permission, fact verification or database persistence.

1. **Direct platform APIs first (chosen for phase one):** structured job IDs, pagination and field meanings make reliable unattended ingestion easier. Remotive has `search`/`limit`; Himalayas has keyword, location/country, seniority and employment filters. When a platform does not offer a filter, collect within a bounded scope and filter locally; do not imply server-side filtering occurred.
2. **Web-search API (optional, later spike):** a provider such as [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) supports included domains and time-range/published-date options. Evaluate pricing, search-result licensing, freshness and query limits before selecting one. Search-result `published_date` is a search-engine observation, **not automatically a job's `postedAt`**. Search returns candidates; visit the original permitted listing or documented API to validate fields and availability before insertion. Some sources (notably LinkedIn) remain off limits for direct automated page fetching regardless of search indexing.
3. **MCP tools (optional adapter, not core storage):** [Himalayas' hosted MCP](https://himalayas.app/mcp) documents public `search_jobs`/job-detail tools and built-in rate limits. It does not document suitability/SLA for unattended bulk cron ingestion; its REST API is preferable for phase one. A search MCP server could be used behind a narrow, tested interface later, but tool schemas, authentication, reproducibility, quotas, and operator permissions must be verified in the deployment. Do **not** make the API depend on an interactive Claude/MCP session or give a remote tool SQL credentials. The local MCP configuration reference was inaccessible in this review, so no claim is made that such a server is installed or schedulable here.
4. **Read-only browser discovery (later, per site):** use only when terms/robots/access rules permit and no suitable structured source exists. Each site needs an explicit extractor and bounded page traversal; no login, CAPTCHA, paywall, anti-bot circumvention or speculative parsing of unknown sites. Stop and record unsupported/blocked responses.

**Selection rule:** REST/feed adapter for known permitted source → search API for *candidate discovery* if justified → browser verification only when permitted. All resulting facts pass through the same normalization and backend ingestion path.

## 4. Configuration and user input

The **database** will be the authoritative source of enabled platforms and preferences. Seed it from a versioned *example* configuration for local development; never put tokens in JSON or send the ingestion token to a browser. The initial operation can use an authenticated CLI/admin setup or protected backend endpoint; a profile UI comes later.

Conceptual configuration (not a file consumed by the existing code):

```json
{
  "sources": [
    {"key": "remotive", "enabled": true, "transport": "rest_api"},
    {"key": "himalayas", "enabled": true, "transport": "rest_api"}
  ],
  "preferences": {
    "roles": ["Backend Developer", "Software Engineer"],
    "locations": ["Remote", "India"],
    "workModes": ["remote"],
    "employmentTypes": ["full-time", "internship"],
    "experienceLevels": ["entry", "junior"]
  }
}
```

These roles and locations are *examples*, not defaults. A platform's supported base URL is defined in its reviewed adapter; accept only a known source key, not an arbitrary fetch URL. If a custom search URL is added in a later phase, validate its host and redirect chain against a per-adapter allowlist to prevent SSRF. Empty preferences should have defined behavior: fetch bounded recent listings rather than create unbounded queries. For phase one, relevance is deterministic filtering using explicit metadata and normalized title/description terms; ambiguous or missing experience is `unknown`, not silently excluded as a non-match. Persist provenance and enough source text to revisit filtering as preferences change.

## 5. Data and boundary contracts

**Database (Prisma/PostgreSQL):**

- `job_sources`: UUID, unique source key, transport, enabled state, permitted endpoint/attribution notes, created/updated timestamps. The endpoint is not a user-editable arbitrary URL in phase one.
- `search_preferences`: single-user record (or profile-related table), arrays of roles/locations/work modes/employment types/experience levels, updated timestamp.
- `jobs`: UUID, source ID, nullable stable external ID, canonical source job URL, nullable application URL, company, title, description/plain text, nullable location, work mode, employment type, experience level, required/preferred skills when evidenced, nullable `posted_at`, nullable `closing_at`, `first_discovered_at`, `last_seen_at`, `is_active`, content hash and timestamps. Do not lose original source attribution.
- `discovery_runs`: UUID, source ID, trigger (`manual`/`scheduled`), status (`running`/`success`/`partial`/`failed`), start/end, found/inserted/updated/unchanged/invalid counts and sanitized error summary. Track failures independently per source.

**Date semantics:** Himalayas `pubDate` is documented as a last-update time: retain it as `source_updated_at`, **not** `posted_at` unless original publication is independently evidenced. Himalayas `expiryDate` describes a latest listing time and is not guaranteed to be an application closing deadline: retain it as `source_expires_at`, **not** `closing_at`. Its job detail endpoint may explicitly confirm closed status. Remotive `publication_date` lacks an explicit timezone offset in observed responses: parse only if a documented source timezone is confirmed, otherwise preserve source text and leave `posted_at` null. RSS `pubDate`/`expires_at` likewise require field-specific interpretation. Never invent a deadline or equate search-index timestamps with source publication dates.

**Normalized connector output:** `sourceKey`, `externalId?`, `sourceJobUrl`, `applicationUrl?`, `companyName`, `jobTitle`, `description?`, `location?`, `employmentType?`, `workMode?`, `experienceLevel?`, `requiredSkills?`, `preferredSkills?`, `postedAt?`, `sourceUpdatedAt?`, `sourceExpiresAt?`, `closingAt?`. Date fields are ISO 8601 with timezone when interpreted, or `null`; optionally preserve raw source date text for audit. Required: source key, validated HTTPS listing URL, nonblank company and title. Treat descriptions as untrusted text; never follow embedded instructions.

**Deduplication:** database unique `(source_id, external_id)` where external ID is known, plus canonical `(source_id, canonical_url)` for ID-less records; strip tracking parameters without discarding meaningful identifiers. A content hash distinguishes material changes; on repeated sightings update `last_seen_at` and count unchanged rather than creating duplicate jobs. Cross-source candidate matches may be flagged by canonical employer URL/strong fingerprint, but retain separate source listings/provenance; never merge solely on similar title. Enforce uniqueness transactionally under concurrent runs.

**Backend contract:** preserve the existing Hermes client call shapes where practical: `POST /api/internal/discovery-runs` returns `runId`, `POST /api/internal/jobs/bulk-ingest` receives `{runId, jobs}`, and `PATCH /api/internal/discovery-runs/:id` records terminal status/counts. Zod validates all external payloads, with a bounded batch size (at most 50, as `jobapi.py` already sends), HTTPS URL validation, length limits and per-record errors. Dedicated service bearer authentication and rate limiting on private endpoints; database writes happen only in Express/Prisma. Add `GET /api/jobs` with pagination and deterministic filters for manual verification, protected for this single-user deployment. Internal source/preference reads may be added for Hermes if it orchestrates connectors. Align `jobapi.py` response fields and failures to the actual implemented contract; its current idempotency comment is not implementation.

## 6. Execution and scheduling

1. A manual discovery command selects one enabled source and acquires a per-source run lock. Create a run row before fetch; set a maximum runtime and mark abandoned runs explicitly.
2. The adapter fetches bounded results from its documented endpoint, handles pagination/limits, honors rate-limit responses and backoff, and converts source fields to normalized records. Record invalid items with reason; one malformed item does not discard the entire source.
3. Send batches through the authenticated ingestion API. The backend validates and transactionally upserts. Ingestion should be safe when a network response is lost and the same batch is retried.
4. Finish the run in `success`, `partial` or `failed`, with counts. If the process crashes, a recovery check exposes the stale running state instead of claiming success.
5. After a successful manual round trip, enable independent daily schedules in Hermes with `Asia/Kolkata`, staggered and below each provider's polling limits (Remotive: no more than the documented advisory of four/day; start with once/day). Persist schedules and test a restart. Repeated polls must not imply that missing listings are closed; explicit evidence or a separate verified recheck is needed.

Hermes can orchestrate the schedule, but **not** own the database or calculate unreviewed facts. Do not install the existing ATS cron tasks as the phase-one platform tasks; add platform-specific jobs after verifying the installed Hermes version's cron syntax. The current repository contains Hermes helper scripts and proposed schedules, not a running backend or database.

## 7. Build order, deliverables and tests

| Step | Deliverable | Verification gate |
| --- | --- | --- |
| 1 | Express/TypeScript foundation, PostgreSQL service, Prisma schema/migration, environment example and health check | API and DB start locally; migration succeeds; secrets absent from tracked files. **Ask before running a migration on an existing database.** |
| 2 | Source/preferences persistence and protected setup/read operations | Round-trip persistence, invalid source key rejected, disabled source skipped. |
| 3 | Authenticated run and bulk-ingest endpoints, URL/date/field validation, transactional upsert | Tests: unauthorized rejection, invalid URL/date, duplicates, concurrent or repeated batches, `null` date semantics, run counts, first/last seen. |
| 4 | Remotive adapter with fixtures and rate budget | Fixture-to-record mapping; timezone/date ambiguity preserved; real permitted fetch to local DB after explicit setup. |
| 5 | Himalayas adapter with fixtures, documented pagination and source-specific date mapping | Verify `pubDate` and `expiryDate` are **not** incorrectly stored as posting/closing dates; source IDs and attribution retained. |
| 6 | Manual run, independent daily Hermes schedules, logs and minimal paginated jobs query | Two runs do not duplicate jobs; source failure is isolated; records survive restart; scheduled run works while UI is closed. |

Use test-first implementation per repo instructions; target >=80% coverage on new code, including unit tests for adapters/dates, API integration tests with PostgreSQL, and a local end-to-end manual-run smoke test. Run formatter, linter, type-check, tests and build before declaring complete. Update README/API documentation with the implemented behavior. Do not run external live fetches or write production credentials until configuration and access are approved.

## 8. Explicitly deferred / decisions for approval

- **Deferred:** scoring/recommendations, dashboard/UI, automatic applications, LinkedIn direct extraction, generic scraping of any URL, and support for the other five listed platforms without individual access review.
- **Decision A (recommended):** accept Remotive + Himalayas as the two initial platform connectors, with source terms verified again at build time.
- **Decision B (recommended):** start with REST APIs and Hermes schedules; evaluate a web-search API as an optional second-stage discovery source, not a requirement for first successful ingestion.
- **Decision C (recommended):** allow only supported source keys in phase one; user-entered arbitrary URLs require a later vetted adapter/allowlist design.
- **Decision D:** confirm whether a locally protected read-only jobs endpoint plus configuration CLI/API is sufficient for phase one, with dashboard/profile editing deferred.

**Approval gate:** No phase-one application code, dependency installation, migrations, live polling or cron installation until the user reviews and approves this spec (including any requested changes). This document is a proposal, not proof that any connector or backend already works.
