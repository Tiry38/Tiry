# Homepage-Reel „Die Herbstallee ist der Showroom“ – Quellen & Nachweise

Stand: 29.11.2026 · Velocenter Hessert · www.velo-center.de

## Aufnahme
- **Alle Bildschirmbilder sind echte Aufnahmen der Live-Seite www.velo-center.de**, aufgenommen am **29.11.2026 zwischen 15:16 und 17:38 Uhr** (Showroom 15:16, alle anderen Szenen 16:40–17:38) (Chromium/Playwright, Bild für Bild, 30 fps; Desktop 1920×1080, Handy = iPhone-15-Ansicht, Hochformat-Seiten 1080×1920).
- Titelbilder: eigene Gestaltung mit der echten Lagerkarte (Screenshot der Live-Seite) und einem Bild der Live-Herbstallee.
- Preise im Video (z. B. i:SY E5 ZR F CX: UVP 4.799 €, 3.999 €*, Schild „–800 €“) = Stand der Live-Seite zum Aufnahmezeitpunkt. Vor dem Posten kurz gegenprüfen, ob das Rad noch so im Bestand ist.
- Die Homepage und die Repos wurden **nicht verändert**. Nur im Aufnahme-Browser:
  - Datum im Schild „Unser Bestand · Stand …“ = Aufnahmetag **29.11.2026** (Tiry-Entscheidung; Live-Seite zeigte 23.11.2026).
  - Seiten-Uhr auf Samstag 11:00 gestellt, damit der Kopf „Jetzt geöffnet“ statt „Geschlossen“ zeigt (Aufnahme war Sonntag).
  - Befristeter Hinweis „Dienstag, 01.12. geschlossen (Bosch-Weiterbildung)“ auf der Startseite für die Aufnahme ausgeblendet, damit das Video länger gültig bleibt.
  - Eingebauter Schalter `__vmSW` der Seite gesetzt: Die Laub-Verwandlung im Showroom läuft sonst auf Rechnern ohne Grafikkarte absichtlich nicht (bei Kunden mit normaler Grafik läuft sie).
  - Der Aufnahme-Rechner hat keine Grafikkarte; die Seite zeigt dort absichtlich nur ein stehendes Hintergrundbild. Der Aufnahme-Browser meldet deshalb eine normale Grafikkarte, damit der Live-Hintergrund (3D-Laub, Maus-Wind, nasse Straße) so läuft wie bei Kunden.
  - Aufnahme-Browser auf Deutsch (de-DE); das Datumsfeld zeigt dadurch `dd.mm.yyyy` (ein deutsches Chrome zeigt `TT.MM.JJJJ`).
  - Für die Allee-Hintergründe wurde der Seiteninhalt unsichtbar geschaltet – es bleibt der echte Live-Hintergrund der Seite (Herbstallee, Maus-Wind, nasse Straße beim Scrollen).
- i:SY-Treffen: **keine Fotos mit Personen** verwendet – gezeigt werden nur Überschrift, Weltrekord-Plakette, „283“ und Urkunde (jedes Bild einzeln geprüft).
- Keine Bestandszahlen, keine Modelljahre, keine Sprache, keine Gesichter.

## Musik & Geräusche
- **Musik:** eigene Komposition (D-Dur, 80 BPM, 13 Takte), Noten in `projekt/audio-quelle/musik.py`. Klang: SoundFont **FluidR3_GM** von Frank Wen, **MIT-Lizenz** (Debian-Paket `fluid-soundfont-gm` 3.1-5.3; Beleg: „I hereby release Fluid under the MIT license“, `/usr/share/doc/fluid-soundfont-gm/copyright`). Kommerzielle Nutzung erlaubt. Freiwilliger Hinweis möglich: „Klavierklang: FluidR3_GM © Frank Wen, MIT-Lizenz“.
- **Geräusche** (Wind, Laub, Freilauf, Klick, Luftzug, Funkeln): selbst synthetisiert, keine fremden Samples (`projekt/audio-quelle/geraeusche.py`).
- Details: `projekt/audio-quelle/LIZENZ.md`.
- Lautheit Endfassung: −14 LUFS (ffmpeg loudnorm, 2 Durchgänge).
- **Stumme Fassung** `reel-9x16-stumm.mp4` für Musik aus der Meta-Audiobibliothek. Suchbegriffe-Vorschläge: „calm piano autumn“, „ambient piano strings“, „soft acoustic guitar lofi“.

## Schriften, Farben, Logo
- Schriften Outfit + Sora aus `velo-center-web/fonts/` (wie die Seite).
- Farben aus dem CSS der Live-Seite: Knopf-/Markenrot `#C8102E` (häufigstes Rot im CSS; `#E2232D` kommt nur in Akzent-Verläufen vor, das Logo-Rot ist `#CF1A2C`), Graphit `#1B1E25`, Weinrot `#6B2C5F`, Kupfer `#B87333`, Papier `#F4EFEA`.
- Logo: `velo-center-web/img/velocenter-logo.svg`.

## Werkzeuge
- Skills: werkzeug-scout, god-skill-reminder, tiry-projekte, zukunfts-design, video-shotcraft (Arbeitsweise, Qualitätsregeln).
- Remotion 4.0.484 (Schnitt/Animation), Playwright + Chromium (Aufnahme), ffmpeg (Kodierung, Lautheit), FluidSynth (Musik).
- Quellprojekt zum Neu-Rendern: `projekt/` → `npm install`, dann `./rendern.sh`. Aufnahmen neu: `projekt/aufnahme/*.js` (Werkzeug `cap.js`).
