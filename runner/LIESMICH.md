# Velocenter-Runner (eigene PCs statt GitHub-Rechner)

Stand 02.12.2026. Ziel (Tiry): alle Repos privat, alles funktioniert wie bisher. Private Repos haben nur begrenzte
GitHub-Minuten (Pro: 3.000/Monat) – unser Verbrauch lag bei ~14.500 Minuten in 8 Tagen. Deshalb übernehmen eigene PCs
die großen Automatiken.

## Einrichten (je PC einmal)
1. GitHub CLI installieren und anmelden: `winget install --id GitHub.cli`, dann `gh auth login` (Anmeldung macht Tiry selbst).
2. Ordner `C:\Velocenter-Runner` mit `runner-einrichten.ps1` und `runner-wsl.sh`.
3. PowerShell **als Administrator**: `powershell -ExecutionPolicy Bypass -File C:\Velocenter-Runner\runner-einrichten.ps1`
4. Beim ersten Mal: Linux-Unterbau (WSL) wird installiert → **PC neu starten** → Schritt 3 wiederholen.
5. Kontrolle: GitHub → Repo → Settings → Actions → Runners (grüner Punkt) oder Actions → „Runner-Test“ → Run workflow.

## Wie es läuft
- Je Repo ein Runner-Dienst im Linux-Unterbau (Ubuntu 24.04, systemd), Name `<PC>-<repo>`, Label `velocenter`.
- Persönliches GitHub-Konto → Runner werden **pro Repo** angemeldet (Konto-weite Runner gibt es nur für Organisationen).
- Autostart: Aufgabenplanung „Velocenter-Runner“ (bei Anmeldung) hält den Linux-Unterbau wach. Niedrige Priorität (Nice 10).
- Mehrere PCs gleichzeitig: GitHub gibt jeden Auftrag dem ersten freien Runner mit Label `velocenter`.

## Noch offen (nächste Schritte)
- Workflows schrittweise auf `runs-on: [self-hosted, velocenter]` umstellen, erst nach erfolgreichem Runner-Test.
- PC aus → keine Fehlermeldungen: Zeitpläne der großen Automatiken vom PC aus anstoßen (verpasste Läufe werden beim
  Einschalten nachgeholt), Kleinigkeiten (Website veröffentlichen) bleiben auf GitHub-Rechnern.
- Danach: GitHub Pro (Tiry) → Repos privat.

## Entfernen
`wsl -d Ubuntu-24.04 -u root -- bash -c 'for d in /home/runner/r-*; do (cd $d && ./svc.sh stop; ./svc.sh uninstall); done'`,
Runner auf GitHub unter Settings → Actions → Runners löschen, Aufgabe „Velocenter-Runner“ in der Aufgabenplanung löschen.
