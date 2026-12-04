# Tiry – Projektleitfaden für Claude

Repo von Tiry mit mehreren Projekten (siehe unten). UI-Sprache und Doku: **Deutsch**.

## Werkzeug-Automatik (Pflicht, jede Aufgabe)
- **Vor jeder Aufgabe den Skill `werkzeug-scout` laden** (`.claude/skills/werkzeug-scout/SKILL.md`): passende Skills und
  Plugins suchen (Konto, offizieller Marktplatz, Netz), laden bzw. zur Installation anbieten und benutzen. Tiry muss das nie sagen.
  Fremden Code vor dem Benutzen lesen; nichts installieren, das Zugangsdaten oder Kundendaten abgreift.
- **Vor jeder Aufgabe auch den Skill `god-skill-reminder` laden** (`.claude/skills/god-skill-reminder/SKILL.md`, neben `werkzeug-scout`): erst Memory lesen, Korrekturen/Regeln von Tiry sofort als Notiz speichern, eigene Fehler als feedback-Notiz, am Ende Selbst-Check. Automatik in `.claude/settings.json`: Hooks `gedaechtnis-start.sh` (startup/resume/clear/compact), `gedaechtnis-korrektur.sh` (erkennt Korrekturen), `gedaechtnis-verdichten.sh` (PreCompact) – blockieren nie, ohne Netz.

## Design-Regeln (Pflicht – für ALLES Visuelle in diesem Repo: Programme, Velo-TV, Webseiten)
- **Vor jeder visuellen Arbeit den Skill `zukunfts-design` laden** (`.claude/skills/zukunfts-design/SKILL.md`) und
  zusätzlich vorhandene Design-Skills (`design-taste-frontend`, `modern-awwwards-web-design`, `artifact-design` bei Artifacts).
  Tiry muss das nie extra sagen.
- Ziel: **Zukunfts-Design, 20 Jahre voraus** – nicht „modern 2026“. Milliarden-Test: Würde jede KI das so bauen? Dann verwerfen.
- **Verboten (KI-Einheitslook):** Glas-Karten/Glaspillen als Hauptstil, Lila-Pink-Verläufe, Aurora-Blobs als Tapete,
  Glows überall, Kachelraster, Kasten-in-Kasten, zentrierter Standard-Hero, Emoji-Icons, Fade-in-up auf allem.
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

## Sprecher (Tiry 04.12.2026, gilt für JEDES Video mit Sprecher)
- Immer **Gemini 3.8 Flash TTS, Stimme G4 `de-de-csagent-3`** (Gemini-API `POST /v1beta/interactions`, Schlüssel aus AI Studio als Netzwerk-Secret/Programm-Einstellung, nie im Chat).
  Stil über `speech_metadata.style` (warm, freundlich, professionell, ruhig). Ganzer Text **in einer Anfrage**, danach per Abgleich (`velo-film/src/abgleich.js`) in Abschnitte teilen – nie Satz für Satz einzeln.
  Gratis 10 Anfragen/Tag je Modell (`gemini-3.8-flash-tts`, Ersatz `gemini-3.8-flash-lite-tts`). Ersatz, wenn Gemini ausfällt: Chirp 3 HD „Charon“, Tempo 0.9.
- Aussprache im Sprechtext: „Velo-Sennter“ (sonst spricht Gemini „Velo-Zenter“), „Velo de Vill“, „Velo-Ei-Di“ locker. Vor dem Rendern Sprecherprobe an Tiry schicken.
