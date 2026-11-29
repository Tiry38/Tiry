# Homepage-Reel – Quellen & Nachweise

**Aktuelle Fassung: 2** (62,5 s, Konzept in `KONZEPT-V2.md`). Fassung 1 liegt in der Git-Historie.

Stand: 29.11.2026 · Velocenter Hessert · www.velo-center.de

## Aufnahme
- **Alle Bildschirmbilder sind echte Aufnahmen der Live-Seite www.velo-center.de**, aufgenommen am **29.11.2026 zwischen 15:16 und 17:38 Uhr** (Showroom 15:16, alle anderen Szenen 16:40–17:38) (Chromium/Playwright, Bild für Bild, 30 fps; Desktop 1920×1080, Handy = iPhone-15-Ansicht, Hochformat-Seiten 1080×1920).
- Titelbilder: eigene Gestaltung mit der echten Lagerkarte KTM Macina Every 840 (Screenshot der Live-Seite) und einem Bild der Live-Herbstallee.
- Fassung 2 aufgenommen am 29.11.2026, 18:18–19:45 Uhr. Räder im Bild (nur aktuelle Modelljahre, nur farbig, kein Gudereit): KTM Macina Every 840 Oxygen Green, 4.499 €, im Laden; Velo de Ville HUBe / HUBe XS, bestellt, Lieferung voraussichtlich KW 49. Vor dem Posten kurz gegenprüfen, ob das noch stimmt.
- Fassung 1 nutzte die Lagerkarte i:SY E5 ZR F CX (UVP 4.799 €, 3.999 €*) – Modelljahr 2024, deshalb in Fassung 2 nicht mehr.
- Die Homepage und die Repos wurden **nicht verändert**. Nur im Aufnahme-Browser:
  - Datum im Schild „Unser Bestand · Stand …“ = Aufnahmetag **29.11.2026** (Tiry-Entscheidung; Live-Seite zeigte 23.11.2026).
  - Seiten-Uhr auf Samstag 11:00 gestellt, damit der Kopf „Jetzt geöffnet“ statt „Geschlossen“ zeigt (Aufnahme war Sonntag).
  - Befristeter Hinweis „Dienstag, 01.12. geschlossen (Bosch-Weiterbildung)“ auf der Startseite für die Aufnahme ausgeblendet, damit das Video länger gültig bleibt.
  - Fassung 2: Startseite nur als Ausschnitt (Showroom und Kachel „Im Laden“ wechseln zufällig durch alle Räder, auch ältere). Menü „Auf Lager“ per Skript geklickt, weil die Menü-Vorschau beim Drüberfahren ebenfalls ein Zufallsrad zeigt. Suchbegriffe per Einfügen statt Tippen, damit kein Zwischenstand mit älteren Modellen erscheint.
  - Eingebauter Schalter `__vmSW` der Seite gesetzt: Die Laub-Verwandlung im Showroom läuft sonst auf Rechnern ohne Grafikkarte absichtlich nicht (bei Kunden mit normaler Grafik läuft sie).
  - Der Aufnahme-Rechner hat keine Grafikkarte; die Seite zeigt dort absichtlich nur ein stehendes Hintergrundbild. Der Aufnahme-Browser meldet deshalb eine normale Grafikkarte, damit der Live-Hintergrund (3D-Laub, Maus-Wind, nasse Straße) so läuft wie bei Kunden.
  - Aufnahme-Browser auf Deutsch (de-DE); das Datumsfeld zeigt dadurch `dd.mm.yyyy` (ein deutsches Chrome zeigt `TT.MM.JJJJ`).
  - Für die Allee-Hintergründe wurde der Seiteninhalt unsichtbar geschaltet – es bleibt der echte Live-Hintergrund der Seite (Herbstallee, Maus-Wind, nasse Straße beim Scrollen).
- i:SY-Treffen: **keine Fotos mit Personen** verwendet – gezeigt werden nur Überschrift, Weltrekord-Plakette, „283“ und Urkunde (jedes Bild einzeln geprüft).
- Keine Bestandszahlen, keine Modelljahre, keine Sprache, keine Gesichter.

## Musik & Geräusche
- **Musik Fassung 2:** eigene Synthese (modern-elektronisch, F-Moll, 96 BPM, Einschläge bei 0/10/55 s), komplett selbst erzeugt mit numpy/scipy, keine SoundFont, keine Samples – `projekt/audio-quelle/v2/` (`LIZENZ.md`).
- **Musik Fassung 1:** eigene Komposition (D-Dur, 80 BPM, 13 Takte), Noten in `projekt/audio-quelle/musik.py`. Klang: SoundFont **FluidR3_GM** von Frank Wen, **MIT-Lizenz** (Debian-Paket `fluid-soundfont-gm` 3.1-5.3; Beleg: „I hereby release Fluid under the MIT license“, `/usr/share/doc/fluid-soundfont-gm/copyright`). Kommerzielle Nutzung erlaubt. Freiwilliger Hinweis möglich: „Klavierklang: FluidR3_GM © Frank Wen, MIT-Lizenz“.
- **Geräusche** (Wind, Laub, Freilauf, Klick, Luftzug, Funkeln): selbst synthetisiert, keine fremden Samples (`projekt/audio-quelle/geraeusche.py`).
- Details: `projekt/audio-quelle/LIZENZ.md`.
- Lautheit Endfassung: −14 LUFS (ffmpeg loudnorm, 2 Durchgänge).
- **Stumme Fassung** `reel-9x16-stumm.mp4` für Musik aus der Meta-Audiobibliothek. Suchbegriffe-Vorschläge: „modern tech ambient“, „corporate electronic minimal“, „cinematic synth pulse“.

## Schriften, Farben, Logo
- Schriften Outfit + Sora aus `velo-center-web/fonts/` (wie die Seite).
- Farben aus dem CSS der Live-Seite: Knopf-/Markenrot `#C8102E` (häufigstes Rot im CSS; `#E2232D` kommt nur in Akzent-Verläufen vor, das Logo-Rot ist `#CF1A2C`), Graphit `#1B1E25`, Weinrot `#6B2C5F`, Kupfer `#B87333`, Papier `#F4EFEA`.
- Logo: `velo-center-web/img/velocenter-logo.svg`.

## Werkzeuge
- Skills: werkzeug-scout, god-skill-reminder, tiry-projekte, zukunfts-design, video-shotcraft (Arbeitsweise, Qualitätsregeln).
- Remotion 4.0.484 (Schnitt/Animation), Playwright + Chromium (Aufnahme), ffmpeg (Kodierung, Lautheit), FluidSynth (Musik).
- Quellprojekt zum Neu-Rendern: `projekt/` → `npm install`, dann `./rendern.sh`. Aufnahmen neu: `projekt/aufnahme/*.js` (Werkzeug `cap.js`).
