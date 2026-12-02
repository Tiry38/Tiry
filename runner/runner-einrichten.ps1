#Requires -RunAsAdministrator
<#
  Velocenter-Runner einrichten (Tiry 02.12.2026)
  Macht diesen PC zu einem „Runner“: Er übernimmt die Automatiken (Velo-Film, Velo-TV, Tempo-Wächter, SparRadar …),
  die sonst auf GitHub-Rechnern laufen. Läuft danach unsichtbar im Hintergrund, startet mit Windows, niedrige Priorität.
  Mehrere PCs (zuhause + Geschäft) gleichzeitig möglich: GitHub gibt die Arbeit dem, der gerade frei ist.

  So starten (PowerShell ALS ADMINISTRATOR):
      powershell -ExecutionPolicy Bypass -File C:\Velocenter-Runner\runner-einrichten.ps1
  Beim ersten Mal wird der Linux-Unterbau (WSL) installiert → PC neu starten → Skript nochmal starten.
  Voraussetzung: GitHub CLI ist angemeldet (gh auth login) – Passwörter/Zugänge gibt man dort selbst ein.
#>
param(
  [string]$Name = $env:COMPUTERNAME,
  [string[]]$Repos = @('Tiry', 'sparradar', 'velocenter-ki-zentrale', 'velo-center-web')
)
# 'Continue': Windows PowerShell 5.1 macht sonst aus jeder Hinweis-Zeile eines Programms (gh, wsl) einen Absturz.
# Fehler werden unten ausdrücklich über $LASTEXITCODE geprüft; Cmdlets bekommen -ErrorAction Stop.
$ErrorActionPreference = 'Continue'
$D = 'Ubuntu-24.04'
$Owner = 'Tiry38'
function Schritt($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Wsl-Liste { ((wsl.exe -l -q 2>$null) -join "`n") -replace "`0", '' -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ } }

Schritt "Velocenter-Runner auf $Name"

# 1. GitHub CLI
$gh = Get-Command gh -ErrorAction SilentlyContinue
if (-not $gh) { throw 'GitHub CLI fehlt. Erst installieren: winget install --id GitHub.cli   danach: gh auth login' }
gh auth status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host "`nIn DIESEM Fenster (Administrator) ist GitHub noch nicht angemeldet." -ForegroundColor Yellow
  Write-Host 'Bitte jetzt hier eingeben:  gh auth login   (GitHub.com → HTTPS → Login with a web browser)'
  Write-Host 'Danach dieses Skript noch einmal starten.'
  exit 1
}

# 2. Linux-Unterbau (WSL + Ubuntu)
Schritt 'Linux-Unterbau (WSL)'
wsl.exe --status 2>&1 | Out-Null
$wslDa = ($LASTEXITCODE -eq 0)
if (-not $wslDa) {
  Write-Host 'WSL wird installiert …'
  wsl.exe --install --no-distribution
  Write-Host "`nBitte den PC jetzt NEU STARTEN und dieses Skript danach noch einmal ausführen." -ForegroundColor Yellow
  exit 0
}
if ((Wsl-Liste) -notcontains $D) {
  Write-Host "$D wird installiert (ohne Benutzer-Abfrage) …"
  wsl.exe --install -d $D --no-launch
  if ((Wsl-Liste) -notcontains $D) {
    $exe = Get-Command 'ubuntu2404.exe' -ErrorAction SilentlyContinue
    if ($exe) { & $exe.Source install --root | Out-Null }
  }
  if ((Wsl-Liste) -notcontains $D) { throw "$D ließ sich nicht einrichten. Bitte Claude Bescheid geben (Ausgabe oben)." }
}

# 3. systemd im Linux-Unterbau einschalten (dort laufen die Runner als Dienste)
Schritt 'Dienste im Linux-Unterbau (systemd)'
# (ohne doppelte Anführungszeichen – Windows PowerShell 5.1 würde sie beim Weitergeben an wsl.exe zerlegen)
wsl.exe -d $D -u root -- bash -c "grep -q ^systemd=true /etc/wsl.conf 2>/dev/null || printf '[boot]
systemd=true
' >> /etc/wsl.conf"
wsl.exe -d $D -u root -- bash -c 'test $(ps -p 1 -o comm=) = systemd'
if ($LASTEXITCODE -ne 0) { wsl.exe --terminate $D | Out-Null; Start-Sleep 3 }

# 4. Linux-Unterbau soll wach bleiben (sonst schläft er nach ein paar Minuten ohne Fenster ein)
Schritt 'Wach halten + Autostart'
$wslcfg = Join-Path $env:USERPROFILE '.wslconfig'
$cfg = if (Test-Path $wslcfg) { Get-Content $wslcfg -Raw } else { '' }
if ($cfg -notmatch 'vmIdleTimeout') {
  if ($cfg -notmatch '\[wsl2\]') { $cfg = "[wsl2]`n" + $cfg }
  $cfg = $cfg -replace '\[wsl2\]', "[wsl2]`nvmIdleTimeout=-1"
  Set-Content -Path $wslcfg -Value $cfg -Encoding ascii -ErrorAction Stop
}
$user = "$env:USERDOMAIN\$env:USERNAME"
$aktion = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless wsl.exe -d $D -u root -e sleep infinity"
$ausloeser = New-ScheduledTaskTrigger -AtLogOn -User $user
$einst = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
$wer = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName 'Velocenter-Runner' -Action $aktion -Trigger $ausloeser -Settings $einst -Principal $wer -Description 'Hält den Linux-Unterbau für die GitHub-Runner wach (Velocenter).' -Force -ErrorAction Stop | Out-Null
Start-ScheduledTask -TaskName 'Velocenter-Runner' -ErrorAction Stop
Write-Host 'Autostart eingerichtet (Aufgabenplanung: „Velocenter-Runner“).'

# 5. Anmeldungen bei GitHub holen (Registrierungs-Tokens, 1 Stunde gültig – werden nirgends gespeichert)
Schritt 'Bei GitHub anmelden'
$paare = foreach ($r in $Repos) {
  $t = gh api -X POST "repos/$Owner/$r/actions/runners/registration-token" --jq .token 2>$null
  if ($LASTEXITCODE -ne 0 -or -not $t) { throw "Keine Anmeldung für $Owner/$r möglich." }
  "$r=$t"
}

# 6. Teil 2 im Linux-Unterbau
Schritt 'Runner einrichten (dauert beim ersten Mal ein paar Minuten)'
$sh = wsl.exe -d $D -u root -- wslpath -a ((Join-Path $PSScriptRoot 'runner-wsl.sh') -replace '\\', '/')
$env:VC_NAME = $Name
$env:VC_TOKENS = ($paare -join ' ')
$env:WSLENV = 'VC_NAME/u:VC_TOKENS/u'
wsl.exe -d $D -u root -- bash -c "tr -d '\r' < '$sh' > /tmp/vc-runner.sh && bash /tmp/vc-runner.sh"
$ok = ($LASTEXITCODE -eq 0)
Remove-Item Env:VC_TOKENS, Env:WSLENV -ErrorAction SilentlyContinue
if (-not $ok) { throw 'Einrichtung im Linux-Unterbau fehlgeschlagen (Ausgabe oben). Bitte Claude Bescheid geben.' }

# 7. Kontrolle bei GitHub
Schritt 'Kontrolle bei GitHub'
Start-Sleep 5
foreach ($r in $Repos) {
  $alle = (gh api "repos/$Owner/$r/actions/runners" | ConvertFrom-Json).runners
  $s = ($alle | Where-Object { $_.name -eq "$Name-$r" } | Select-Object -First 1).status
  Write-Host ("{0,-24} {1}" -f $r, $(if ($s -eq 'online') { 'online ✓' } elseif ($s) { $s } else { 'nicht gefunden' }))
}
Write-Host "`nFertig. Dieser PC übernimmt jetzt Automatiken, sobald er an ist." -ForegroundColor Green
