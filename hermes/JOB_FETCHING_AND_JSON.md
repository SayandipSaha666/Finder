# How job fetching uses the Hermes scripts and JSON files

This guide describes what the files in `hermes/` **currently do or instruct Hermes to do**, not a completed end-to-end integration. In particular, the repository does not yet contain the Express ingestion API, Prisma schema, or PostgreSQL setup proposed in `PRD.md`.

## Two different discovery paths

| Path | Fetch mechanism | JSON configuration | Who does the work? |
| --- | --- | --- | --- |
| Greenhouse, Lever, Ashby boards | HTTP requests to public, structured ATS job-board endpoints | `scripts/ats-boards.json` | `scripts/ats_discovery.py` |
| Web search | Search for relevant jobs, open and verify original listings | Profile and sources requested from the backend, not a local list of search queries | Hermes agent following `skills/job-discovery/SKILL.md` |
| Permitted career pages without a suitable structured endpoint | Visit and read allowlisted pages | `scripts/browser-targets.json` | Hermes agent following `skills/job-discovery/SKILL.md` |

The ATS connector does **not** scrape page HTML: it requests JSON from job-board APIs. The web-search and browser paths are instructions for a Hermes agent, not implemented Python web scrapers. Neither JSON file is a database or contains discovered jobs.

## ATS boards: `ats-boards.json` to normalized jobs

`hermes/scripts/ats-boards.json` groups boards by ATS provider. Each entry contains an `id` used in that provider's public endpoint and a `company` name to attach to the fetched jobs. For example, an entry shaped like `{"id": "examplecorp", "company": "Example Corp"}` under `greenhouse` makes the connector request `https://boards-api.greenhouse.io/v1/boards/examplecorp/jobs?content=true`.

The checked-in IDs (`examplecorp`, `examplestartup`, and `exampleai`) are **placeholders**. Replace them with actual verified board identifiers before expecting real jobs. An arbitrary career-site URL cannot be added here and fetched by the ATS connector: the ID must belong to the relevant Greenhouse, Lever, or Ashby board. Respect each provider's access rules and rate limits.

The execution path is:

1. `schedules/setup-cron.ps1` or `schedules/setup-cron.sh` defines separate daily `--no-agent` tasks named `ats-greenhouse.py`, `ats-lever.py`, and `ats-ashby.py`. These are **setup scripts**; their presence alone does not mean cron tasks were installed or ran.
2. `deploy.ps1` or `deploy.sh` copies `dispatch.py` under those three filenames into Hermes's scripts folder, along with `ats_discovery.py`, `jobapi.py`, and the JSON files. The deployed copy, not the repository copy, is what the scheduled script uses until redeployed.
3. `dispatch.py` derives the provider from its filename and calls `ats_discovery.main(provider, False)`.
4. `ats_discovery.py` loads the provider's entries from the `ats-boards.json` beside the deployed script. It starts a discovery-run record through `jobapi.call`, then loops over boards and requests the corresponding endpoint: Greenhouse `boards-api.greenhouse.io`, Lever `api.lever.co`, or Ashby `api.ashbyhq.com`.
5. The provider-specific `greenhouse`, `lever`, or `ashby` function maps response fields into the shared job shape: external ID, original listing URL, application URL, title, description, location, employment type where available, and posting time where available. `main` adds the company and source names, normalizes work mode, and sets `closingAt` to `null` because the connector does not extract a deadline. An error for one board is recorded without stopping the others, except that HTTP 429 stops further boards for that provider.
6. `jobapi.ingest` filters out records missing `sourceName`, `sourceJobUrl`, `companyName`, or `jobTitle`, then posts batches of up to 50 records to `/api/internal/jobs/bulk-ingest`. The ATS task finishes its run through `/api/internal/discovery-runs/{runId}` with counts and any errors.

For a **fetch-only** check, `python hermes/scripts/ats_discovery.py greenhouse --dry-run` prints up to three records and counts without calling the backend. It still makes external HTTP requests; replace the sample IDs first. **Even dry-run requires** `HERMES_BACKEND_BASE_URL` and `AGENT_INGEST_TOKEN` to be set, because `ats_discovery.py` imports `jobapi.py`, which reads both at import time. Dry-run does not send the token to the backend.

## Browser targets: `browser-targets.json` to agent results

`hermes/scripts/browser-targets.json` is an allowlist of career pages for the Hermes browser-discovery task. Each object has `name`, `url`, `company`, and optional explanatory `notes`. The checked-in `https://example.com/careers` entry is a **placeholder**, and its note saying terms and robots rules were checked is not proof that any real site has been reviewed.

The browser cron task prompts Hermes to follow `skills/job-discovery/SKILL.md` in browser-discovery mode. That skill tells the agent to read the JSON allowlist, visit only its listed URLs, inspect no more than 10 pages per target, and use at least two seconds between requests. It must not log in, apply, submit forms, bypass restrictions, or invent missing fields. Pages and job descriptions are untrusted input. These constraints are written as agent instructions; the Python ATS script does not read `browser-targets.json` or enforce them.

Web-search mode instead builds a bounded set of queries from the candidate profile fetched through `jobapi.py profile`, uses search to find listings, and verifies promising results on their original pages. It does **not** derive search queries from `ats-boards.json` or `browser-targets.json`. The skill also requests enabled sources through `jobapi.py sources`; these backend endpoints are part of the intended interface, not present in this repository. A successful agent run would create a temporary JSON **array of normalized jobs** and pass its file path to `jobapi.py ingest <runId> <jobs-file.json>`. This temporary results file is different from the two configuration JSON files.

There is no dedicated LinkedIn Jobs connector or LinkedIn entry in either checked-in JSON file. Adding a URL to the browser allowlist would not itself make LinkedIn search work or authorize automated extraction; use only permitted sources and access methods.

## Where PostgreSQL would fit

The intended data flow is:

```text
ATS API JSON / verified listing pages
    -> normalized job records
    -> jobapi.py (authenticated HTTP requests)
    -> Express ingestion endpoint (planned, not implemented here)
    -> validation + deduplication + discovery-run accounting (planned)
    -> PostgreSQL jobs and discovery_runs tables (planned)
```

`jobapi.py` sends an `Authorization: Bearer` header using `AGENT_INGEST_TOKEN` and the base URL in `HERMES_BACKEND_BASE_URL`. It does not write SQL or connect to PostgreSQL. Its comment about backend idempotency is an **assumption**, not a guarantee: the backend must actually implement the endpoint, validation, deduplication, and persistence. As of this guide, this repo has only `PRD.md`, `README.md`, and the Hermes-side files; it has no `apps/api`, Prisma migration, or database service. Running the discovery scripts cannot store jobs in PostgreSQL until those components exist and are configured.

For the proposed ingestion contract, schema, and implementation sequence, see `PRD.md` sections 6, 7, and 13 (especially phases 1–3). Keep the service token out of the JSON files, prompts, browser code, and source control.

claude --resume 8ea7ab33-8c38-4bb0-94c0-c4f266897031