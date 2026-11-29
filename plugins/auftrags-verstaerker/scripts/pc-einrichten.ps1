# Richtet den Auftrags-Verstärker auf Tirys Windows-PC für ALLE Projekte ein (Scope user). Mehrfach ausführbar.
# Mit Git Bash: Plugin aus dem Marktplatz "tiry" (Repo Tiry38/Tiry). Ohne Git Bash: PowerShell-Hooks + Skill in ~/.claude.
$ErrorActionPreference = 'Stop'
$gitBash = (Get-Command bash -ErrorAction SilentlyContinue) -or (Test-Path "$env:ProgramFiles\Git\bin\bash.exe") -or $env:CLAUDE_CODE_GIT_BASH_PATH
if ($gitBash) {
  claude plugin install auftrags-verstaerker --marketplace Tiry38/Tiry --scope user
  Write-Host "Fertig: Plugin auftrags-verstaerker ist fuer alle Projekte an. Neue Sitzung starten."
  exit 0
}
$ziel = Join-Path $HOME '.claude'
$hooks = Join-Path $ziel 'hooks'; $skills = Join-Path $ziel 'skills\auftrags-verstaerker'
New-Item -ItemType Directory -Force -Path $hooks, $skills | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'auftrags-verstaerker.ps1') $hooks -Force
Copy-Item (Join-Path $PSScriptRoot '..\skills\auftrags-verstaerker\SKILL.md') $skills -Force
# Die .ps1 sucht den Skill relativ: ~/.claude/hooks/../skills/... passt.
$datei = Join-Path $ziel 'settings.json'
$s = if (Test-Path $datei) { Get-Content $datei -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
if (-not $s.hooks) { $s | Add-Member hooks ([pscustomobject]@{}) }
$cmd = { param($m) "& `"$hooks\auftrags-verstaerker.ps1`" $m" }
foreach ($ev in @(@('SessionStart','start'), @('UserPromptSubmit','prompt'))) {
  $liste = @($s.hooks.($ev[0]))
  if (($liste | ConvertTo-Json -Depth 10) -match 'auftrags-verstaerker') { continue }
  $e = [pscustomobject]@{ hooks = @([pscustomobject]@{ type = 'command'; shell = 'powershell'; command = (& $cmd $ev[1]); timeout = 10 }) }
  if ($ev[0] -eq 'SessionStart') { $e | Add-Member matcher 'startup|resume|clear|compact' }
  $neu = @($liste | Where-Object { $_ }) + $e
  if ($s.hooks.PSObject.Properties[$ev[0]]) { $s.hooks.($ev[0]) = $neu } else { $s.hooks | Add-Member $ev[0] $neu }
}
$s | ConvertTo-Json -Depth 20 | Set-Content $datei -Encoding UTF8
Write-Host "Fertig (ohne Git Bash): PowerShell-Hooks + Skill in $ziel eingetragen. Neue Sitzung starten."
