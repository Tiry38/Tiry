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
  # Repo:Anzahl = so viele Runner laufen für dieses Repo parallel (Tiry: Tempo-Wächter, Bilder-Agent, Showroom-Video, Velo-Film)
  [string[]]$Repos = @('Tiry:3', 'sparradar:2', 'velocenter-ki-zentrale', 'velo-center-web'),
  [string]$Speicher = '20GB'   # Arbeitsspeicher für den Linux-Unterbau (von 32 GB)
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
$vorher = $cfg
if ($cfg -notmatch '\[wsl2\]') { $cfg = "[wsl2]`n" + $cfg }
if ($cfg -notmatch 'vmIdleTimeout') { $cfg = $cfg -replace '\[wsl2\]', "[wsl2]`nvmIdleTimeout=-1" }
if ($cfg -notmatch '(?m)^memory=') { $cfg = $cfg -replace '\[wsl2\]', "[wsl2]`nmemory=$Speicher" }
if ($cfg -ne $vorher) {
  Set-Content -Path $wslcfg -Value $cfg -Encoding ascii -ErrorAction Stop
  Write-Host "Linux-Unterbau: Arbeitsspeicher $Speicher, bleibt wach – wird neu gestartet …"
  Stop-ScheduledTask -TaskName 'Velocenter-Runner' -ErrorAction SilentlyContinue
  wsl.exe --shutdown | Out-Null; Start-Sleep 5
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
$tok = @{}
$paare = foreach ($e in $Repos) {
  $r = ($e -split ':')[0]
  $t = gh api -X POST "repos/$Owner/$r/actions/runners/registration-token" --jq .token 2>$null
  if ($LASTEXITCODE -ne 0 -or -not $t) { throw "Keine Anmeldung für $Owner/$r möglich." }
  $tok[$r] = $t
  "$e=$t"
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

# 6b. Windows-Runner für Tiry (Velo-Film baut ein Windows-Setup – das geht nur unter Windows). Label „velocenter-win“.
#     Läuft als Hintergrund-Aufgabe unter dem angemeldeten Benutzer (wie der Linux-Teil), nicht als Dienst: der Dienst mit
#     „Netzwerkdienst“ startete auf deutschem Windows nicht (Fehler 1068, 02.12.2026). Windows-Setups baut man ohnehin besser als Benutzer.
Schritt 'Windows-Runner (für Velo-Film / Windows-Programme)'
$wd = Join-Path $PSScriptRoot 'win-Tiry'
$wsvcName = "actions.runner.$Owner-Tiry.$Name-Tiry-win"
$wsvc = Get-Service -Name $wsvcName -ErrorAction SilentlyContinue
if ($wsvc) {
  Write-Host 'alter Windows-Dienst wird entfernt (Runner-Anmeldung bleibt) …'
  Stop-Service -Name $wsvcName -Force -ErrorAction SilentlyContinue
  sc.exe delete $wsvcName | Out-Null
  Remove-Item (Join-Path $wd '.service') -ErrorAction SilentlyContinue
}
if (-not (Test-Path (Join-Path $wd '.runner'))) {
  $rel = gh api repos/actions/runner/releases/latest | ConvertFrom-Json
  $ver = $rel.tag_name.TrimStart('v')
  $asset = $rel.assets | Where-Object { $_.name -eq "actions-runner-win-x64-$ver.zip" } | Select-Object -First 1
  if (-not $asset) { throw 'Runner-Paket für Windows nicht gefunden.' }
  if (Test-Path $wd) { Remove-Item $wd -Recurse -Force -ErrorAction SilentlyContinue }
  New-Item -ItemType Directory -Force -Path $wd | Out-Null
  $zip = Join-Path $env:TEMP $asset.name
  Invoke-WebRequest -UseBasicParsing -Uri $asset.browser_download_url -OutFile $zip -ErrorAction Stop
  if ($asset.digest) {
    $soll = ($asset.digest -replace '^sha256:', '').ToUpper()
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $soll) { throw 'Prüfsumme des Windows-Runner-Pakets stimmt nicht – abgebrochen.' }
  }
  Expand-Archive -Path $zip -DestinationPath $wd -Force -ErrorAction Stop
  Remove-Item $zip -ErrorAction SilentlyContinue
  Push-Location $wd
  .\config.cmd --unattended --replace --url "https://github.com/$Owner/Tiry" --token $tok['Tiry'] --name "$Name-Tiry-win" --labels velocenter-win --work _work
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0) { throw 'Windows-Runner ließ sich nicht einrichten (Ausgabe oben).' }
} else { Write-Host 'Runner-Anmeldung vorhanden.' }
icacls $wd /grant "${user}:(OI)(CI)M" /T /Q | Out-Null
# PowerShell-Schritte der Automatiken dürfen laufen – NUR für Prozesse dieses Runners (nicht für den ganzen PC).
$envf = Join-Path $wd '.env'
if (-not ((Test-Path $envf) -and (Select-String -Path $envf -Pattern '^PSExecutionPolicyPreference=' -Quiet))) { Add-Content -Path $envf -Value 'PSExecutionPolicyPreference=Bypass' -Encoding ascii }
$wa = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$wd\run.cmd`"" -WorkingDirectory $wd
$wt = New-ScheduledTaskTrigger -AtLogOn -User $user
$ws = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -Priority 7 -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName 'Velocenter-Runner Windows' -Action $wa -Trigger $wt -Settings $ws -Principal $wer -Description 'GitHub-Runner (Windows) für Velo-Film – läuft beim Anmelden im Hintergrund.' -Force -ErrorAction Stop | Out-Null
Stop-ScheduledTask -TaskName 'Velocenter-Runner Windows' -ErrorAction SilentlyContinue
Get-Process -Name 'Runner.Listener', 'Runner.Worker' -ErrorAction SilentlyContinue | Stop-Process -Force   # alter Prozess kennt neue Einstellungen nicht
Start-Sleep 2
Start-ScheduledTask -TaskName 'Velocenter-Runner Windows' -ErrorAction Stop
Write-Host 'Windows-Runner läuft im Hintergrund (Aufgabenplanung: „Velocenter-Runner Windows“).'

# 7. Zeitpläne: der PC stößt die täglichen Homepage-Automatiken selbst an (PC aus = kein Lauf, kein Fehler;
#    verpasste Termine holt die Aufgabenplanung nach dem Einschalten nach). Mehrere PCs: zeitplan.ps1 prüft, ob schon gelaufen.
Schritt 'Zeitpläne (Aufgabenplanung)'
$zp = Join-Path $PSScriptRoot 'zeitplan.ps1'
$plaene = @(
  @{ N = 'Velocenter Bilder-Agent';   R = 'Tiry'; W = 'homepage-bilder.yml';   Z = '02:23'; S = 12 },
  @{ N = 'Velocenter Tempo-Wächter';  R = 'Tiry'; W = 'homepage-tempo.yml';    Z = '03:41'; S = 12 },
  @{ N = 'Velocenter Showroom-Video'; R = 'Tiry'; W = 'velo-tv-showroom.yml'; Z = '05:41'; S = 12 }
)
foreach ($p in $plaene) {
  $a = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument ("--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$zp`" -Repo {0} -Workflow {1} -MinStunden {2}" -f $p.R, $p.W, $p.S)
  $t = New-ScheduledTaskTrigger -Daily -At $p.Z
  $st = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
  Register-ScheduledTask -TaskName $p.N -Action $a -Trigger $t -Settings $st -Principal $wer -Description "Stößt $($p.W) in $Owner/$($p.R) an (Velocenter-Runner)." -Force -ErrorAction Stop | Out-Null
  Write-Host ("{0,-28} täglich {1} (verpasst = nach dem Einschalten)" -f $p.N, $p.Z)
}

# 8. Kontrolle bei GitHub
Schritt 'Kontrolle bei GitHub'
Start-Sleep 5
foreach ($e in $Repos) {
  $r = ($e -split ':')[0]
  $alle = (gh api "repos/$Owner/$r/actions/runners" | ConvertFrom-Json).runners | Where-Object { $_.name -like "$Name-$r*" }
  foreach ($x in $alle) { Write-Host ("{0,-28} {1}" -f $x.name, $(if ($x.status -eq 'online') { 'online ✓' } else { $x.status })) }
  if (-not $alle) { Write-Host ("{0,-28} nicht gefunden" -f $r) }
}
Write-Host "`nFertig. Dieser PC übernimmt jetzt Automatiken, sobald er an ist." -ForegroundColor Green
