#!/usr/bin/env bash
# Creates the 8 scheduled tasks from the PRD (section 10).
# Linux/macOS/Git Bash:   ./hermes/schedules/setup-cron.sh
# Create all paused:      CRON_EXTRA=--paused ./hermes/schedules/setup-cron.sh
# Hermes in Docker:       HERMES='docker exec hermes hermes' ./hermes/schedules/setup-cron.sh
set -euo pipefail
HERMES=${HERMES:-hermes}
COMMON='--timezone Asia/Kolkata --catch-up on --deliver local'

# Deterministic jobs: no LLM, stdout is saved under cron/output
$HERMES cron create '0 8 * * *'   --no-agent --script ats-greenhouse.py --name daily-greenhouse-discovery   $COMMON ${CRON_EXTRA:-}
$HERMES cron create '20 8 * * *'  --no-agent --script ats-lever.py      --name daily-lever-discovery        $COMMON ${CRON_EXTRA:-}
$HERMES cron create '40 8 * * *'  --no-agent --script ats-ashby.py      --name daily-ashby-discovery        $COMMON ${CRON_EXTRA:-}
$HERMES cron create '0 10 * * *'  --no-agent --script recalc.py         --name daily-recommendation-refresh $COMMON ${CRON_EXTRA:-}
$HERMES cron create '15 10 * * *' --no-agent --script summary.py        --name daily-discovery-summary      $COMMON ${CRON_EXTRA:-}

# Agent jobs: skill-backed, prompts stay short because the skill holds the procedure
$HERMES cron create '0 9 * * *' 'Follow the job-discovery skill in web-search mode (run_type daily_search, source web-search). Stay inside its hard limits and rules. Reply with only the run summary the skill specifies.' --skill job-discovery --name daily-web-search-discovery $COMMON ${CRON_EXTRA:-}
$HERMES cron create '30 9 * * *' 'Follow the job-discovery skill in browser-discovery mode (run_type daily_search, source browser). Visit only the allowlisted targets. Reply with only the run summary the skill specifies.' --skill job-discovery --name daily-browser-discovery $COMMON ${CRON_EXTRA:-}
$HERMES cron create '30 10 * * 0' 'Follow the job-discovery skill in weekly-recheck mode (run_type weekly_recheck). Mark a job closed only on explicit evidence; anything inconclusive is unknown. Reply with only the run summary the skill specifies.' --skill job-discovery --name weekly-job-recheck $COMMON ${CRON_EXTRA:-}

$HERMES cron list
