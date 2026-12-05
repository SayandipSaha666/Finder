# hermes/ folder: Hermes job discovery pipeline

Unzip this folder into the root of your job-discovery-agent repo, so the layout is:

hermes/
  deploy.ps1                  Windows: copy scripts into the Hermes home
  deploy.sh                   Linux VPS (Docker): copy scripts into the Hermes data folder
  scripts/                    helper scripts (jobapi.py, ats_discovery.py, dispatch.py) + board lists
  skills/job-discovery/       the Hermes skill (SKILL.md)
  schedules/setup-cron.ps1    create the 8 scheduled tasks (Windows)
  schedules/setup-cron.sh     create the 8 scheduled tasks (Linux, Git Bash, Docker)

Edit scripts/ats-boards.json (companies to fetch) and scripts/browser-targets.json (pages you are allowed to visit),
then follow the Windows or VPS guide.

For a file-by-file explanation of the ATS connector, JSON configuration, Hermes discovery modes, and the intended backend ingestion flow, see [JOB_FETCHING_AND_JSON.md](JOB_FETCHING_AND_JSON.md).
