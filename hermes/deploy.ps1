# Windows: copies the helper scripts into the Hermes scripts folder.
# Run from the project root in PowerShell, after every change to hermes\scripts:
#   .\hermes\deploy.ps1
$ErrorActionPreference = 'Stop'
$home_ = if ($env:HERMES_HOME) { $env:HERMES_HOME } else { Join-Path $env:LOCALAPPDATA 'hermes' }
$dest = Join-Path $home_ 'scripts'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

# Hermes only runs script files that live inside its scripts folder, so we copy (no shortcuts or links)
Copy-Item 'hermes\scripts\*' $dest -Force
foreach ($n in 'ats-greenhouse', 'ats-lever', 'ats-ashby', 'recalc', 'summary') {
    Copy-Item 'hermes\scripts\dispatch.py' (Join-Path $dest "$n.py") -Force
}
Write-Host "Deployed scripts to $dest"
Write-Host "Set JOB_SCRIPTS_DIR in your Hermes .env to: $($dest -replace '\\', '/')"
