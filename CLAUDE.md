# Tiry – Projektleitfaden für Claude

Repo von Tiry mit mehreren Projekten (siehe unten). UI-Sprache und Doku: **Deutsch**.

## Werkzeug-Automatik (Pflicht, jede Aufgabe)
- **Vor jeder Aufgabe den Skill `werkzeug-scout` laden** (`.claude/skills/werkzeug-scout/SKILL.md`): passende Skills und
  Plugins suchen (Konto, offizieller Marktplatz, Netz), laden bzw. zur Installation anbieten und benutzen. Tiry muss das nie sagen.
  Fremden Code vor dem Benutzen lesen; nichts installieren, das Zugangsdaten oder Kundendaten abgreift.

## Design-Regeln (Pflicht – für ALLES Visuelle in diesem Repo: Programme, Velo-TV, Webseiten)
- **Vor jeder visuellen Arbeit den Skill `zukunfts-design` laden** (`.claude/skills/zukunfts-design/SKILL.md`) und
  zusätzlich vorhandene Design-Skills (`design-taste-frontend`, `modern-awwwards-web-design`, `artifact-design` bei Artifacts).
  Tiry muss das nie extra sagen.
- Ziel: **Zukunfts-Design, 20 Jahre voraus** – nicht „modern 2026“. Milliarden-Test: Würde jede KI das so bauen? Dann verwerfen.
- **Verboten (KI-Einheitslook):** Glas-Karten/Glaspillen als Hauptstil, Lila-Pink-Verläufe, Aurora-Blobs als Tapete,
  Glows überall, Kachelraster, Kasten-in-Kasten, zentrierter Standard-Hero, Emoji-Icons, Fade-in-up auf allem.
- **Auch im Detail verboten (nie wieder):** Eyebrow-Kennungen über Überschriften (Linie + „NACHRICHT“), gesperrte Mono-Versalien
  als Deko-Beschriftung, „01/02“-Nummerierung als Schmuck. Vor jeder Abgabe **jedes einzelne Element** gegen KI-Klischees prüfen (siehe Skill).
- **Pflicht:** Konzept-Satz + Signatur-Moment vor dem Code; mind. 3 Zukunfts-Techniken (Räumlichkeit/WebGL, generative
  Shader-Oberflächen, Feder-Physik, Typografie als Architektur, gebrochenes Editorial-Raster, Material/Grain,
  morphende Übergänge, reaktive Umgebung). Farbe: ein Grundton + ein radikaler Akzent (oklch).
- Kontrast Text ≥ 4.5:1, Tipp-Flächen ≥ 44 px, `prefers-reduced-motion` beachten, kein horizontales Scrollen.

## Arbeitsweise
- Änderungen klein und getestet; nach UI-Änderungen Smoke-Screenshots prüfen.
- Keine Geheimnisse committen (API-Keys, Service-Accounts). Secrets nur über GitHub-Secrets bzw. verschlüsselte Settings.

## WoW-Forever-Add-ons
- **WoW-Forever-Add-ons** in `wow-addons/` – eigener Leitfaden `wow-addons/CLAUDE.md`, Stand in `wow-addons/UEBERGABE.md`.
  Für Arbeit dort gelten die Regeln aus `wow-addons/CLAUDE.md`.
  Arbeitsstand im Branch **`claude/wow-addons`**, bis Tiry ihn nach `main` holt. Skills dafür: `.claude/skills/wow-*`.

## Velo-TV (Ladenfernseher)
- Ordner `velo-tv/`, Leitfaden `velo-tv/LIESMICH.md`. Electron-Programm: Büro-PC = Zentrale, Kasse und zweiter Büro-PC = Bedienplätze,
  LG-Fernseher zeigt `http://<Zentrale>:8833` im Browser. Markenbasis = neue Homepage (tiry38.github.io/velo-center-web): Herbstfoto und Velocenter-Rot bleiben; bei Neugestaltung gilt `zukunfts-design` (kein Milchglas-/Pillen-Einheitslook).
- `npm test` muss grün sein; nach UI-Änderungen den Smoke-Test (siehe LIESMICH) laufen lassen und Screenshots ansehen.

## Tiry's Mails (email-aufraeumer/)
- **Updates wie SparRadar:** Die PC-Oberfläche (`src/renderer`) kommt als geprüftes Paket von `tiry38.github.io/downloads/mails-pc/`
  (Workflow `tirys-mails-web.yml`, Lader `src/main/oberflaeche.ts`, SHA-256 je Datei). Das Programm selbst (Installer) nur bei Änderungen an `src/main`/`src/core`.
  Braucht die Oberfläche eine neue Programm-Funktion (`api.rufe('…')`), nimmt ein älteres Programm das Paket nicht – erst nach dem Programm-Update.
- **Bei jeder Änderung, die Tiry merkt:** oben in `src/renderer/neu.ts` einen Eintrag mit der nächsthöheren Nummer ergänzen (einfaches Deutsch) – das zeigt das Fenster „Neu in Tiry’s Mails“.
- Beim Hochladen immer die Versionsnummer nennen (`0.1.<Lauf-Nr. von email-aufraeumer.yml>`).
