# Creates the 8 scheduled tasks from the PRD (section 10) on Windows.
# Run from the project root in PowerShell:
#   .\hermes\schedules\setup-cron.ps1            (create enabled)
#   .\hermes\schedules\setup-cron.ps1 -Paused    (create everything paused, for testing)
param([switch]$Paused)

$common = @('--timezone', 'Asia/Kolkata', '--catch-up', 'on', '--deliver', 'local')
if ($Paused) { $common += '--paused' }

function Add-ScriptJob($schedule, $script, $name) {
    hermes cron create $schedule --no-agent --script $script --name $name @common
    if ($LASTEXITCODE -ne 0) { throw "Failed to create $name" }
}

function Add-AgentJob($schedule, $prompt, $name) {
    hermes cron create $schedule $prompt --skill job-discovery --name $name @common
    if ($LASTEXITCODE -ne 0) { throw "Failed to create $name" }
}

# Deterministic jobs: no LLM, stdout is saved under cron\output
Add-ScriptJob '0 8 * * *'   'ats-greenhouse.py' 'daily-greenhouse-discovery'
Add-ScriptJob '20 8 * * *'  'ats-lever.py'      'daily-lever-discovery'
Add-ScriptJob '40 8 * * *'  'ats-ashby.py'      'daily-ashby-discovery'
Add-ScriptJob '0 10 * * *'  'recalc.py'         'daily-recommendation-refresh'
Add-ScriptJob '15 10 * * *' 'summary.py'        'daily-discovery-summary'

# Agent jobs: skill-backed, prompts stay short because the skill holds the procedure
Add-AgentJob '0 9 * * *'   'Follow the job-discovery skill in web-search mode (run_type daily_search, source web-search). Stay inside its hard limits and rules. Reply with only the run summary the skill specifies.' 'daily-web-search-discovery'
Add-AgentJob '30 9 * * *'  'Follow the job-discovery skill in browser-discovery mode (run_type daily_search, source browser). Visit only the allowlisted targets. Reply with only the run summary the skill specifies.' 'daily-browser-discovery'
Add-AgentJob '30 10 * * 0' 'Follow the job-discovery skill in weekly-recheck mode (run_type weekly_recheck). Mark a job closed only on explicit evidence; anything inconclusive is unknown. Reply with only the run summary the skill specifies.' 'weekly-job-recheck'

hermes cron list
