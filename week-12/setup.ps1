param([switch]$InstallSkill)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
foreach ($f in @("package.json","week-3/db.ts","week-5/market-stats.ts","week-6/property-embeddings.json","week-8/rag-agent.ts","week-8/rag-index.json")) {
    if (-not (Test-Path -LiteralPath $f)) { Write-Warning "Missing prerequisite: $f" }
}
npm.cmd install nodemailer
if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
npx.cmd tsx week-12/test-final.ts
if ($LASTEXITCODE -ne 0) { throw "Automated tests failed" }

if ($InstallSkill) {
    $workspace = Join-Path $HOME ".openclaw\workspace"
    $skills = Join-Path $workspace "skills"
    if (-not (Test-Path $workspace)) { throw "OpenClaw workspace not found. Check agents.defaults.workspace." }
    $backup = Join-Path $workspace ("idx-skill-backup-" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force $skills,$backup | Out-Null
    # Keep previous IDX skills recoverable but avoid competing routes during the final demo.
    foreach ($name in @("idx-property-search","idx-market-analysis","idx-semantic-search","idx-hybrid-search","idx-rag","idx-coordinator","idx-final-assistant")) {
        $old = Join-Path $skills $name
        if (Test-Path -LiteralPath $old) { Move-Item -LiteralPath $old -Destination $backup }
    }
    Copy-Item -LiteralPath ".\week-10\skills\idx-final-assistant" -Destination $skills -Recurse
    Write-Host "Unified skill installed. Previous IDX skills backed up at: $backup"
}
Write-Host "Next: run npx.cmd tsx week-10/whatsapp.ts demo-local 'Find 2 bedroom condos in Irvine under 800k'"
