<#
  Velocenter-Runner – Zeitplan (Tiry 02.12.2026). Wird von der Aufgabenplanung gestartet (runner-einrichten.ps1 legt die
  Aufgaben an) und stößt eine Automatik an, die dann auf einem eigenen PC läuft. PC aus = kein Lauf, kein Fehler;
  verpasste Termine startet die Aufgabenplanung nach dem Einschalten. Mehrere PCs: läuft nur, wenn die Automatik in den
  letzten -MinStunden noch nicht gestartet wurde (sonst hätten zwei PCs sie doppelt angestoßen).
#>
param(
  [Parameter(Mandatory)][string]$Repo,
  [Parameter(Mandatory)][string]$Workflow,
  [int]$MinStunden = 12,
  [string]$Owner = 'Tiry38'
)
$ErrorActionPreference = 'Continue'
$log = Join-Path $PSScriptRoot 'zeitplan.log'
function Log($t) { Add-Content -Path $log -Value ("{0:yyyy-MM-dd HH:mm} {1}/{2}: {3}" -f (Get-Date), $Repo, $Workflow, $t) -Encoding utf8 }
$letzter = gh run list -R "$Owner/$Repo" --workflow $Workflow --limit 1 --json createdAt --jq '.[0].createdAt' 2>$null
if ($LASTEXITCODE -ne 0) { Log 'GitHub nicht erreichbar oder gh nicht angemeldet – nichts gestartet'; exit 0 }
if ($letzter) {
  $alter = ((Get-Date).ToUniversalTime() - [DateTimeOffset]::Parse($letzter).UtcDateTime).TotalHours
  if ($alter -lt $MinStunden) { Log ("schon vor {0:N1} h gestartet – übersprungen" -f $alter); exit 0 }
}
gh workflow run $Workflow -R "$Owner/$Repo" --ref main 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) { Log 'gestartet' } else { Log 'Start fehlgeschlagen (Automatik ausgeschaltet?)' }
