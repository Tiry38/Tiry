# Velo-TV – Ladenfernseher für Velocenter Hessert

Windows-Programm (Electron). Dateien hineinziehen, sortieren, planen – der LG-Fernseher im Laden zeigt es per WLAN.
Alle PCs mit Velo-TV sehen jede Änderung sofort. Design wie die neue Homepage (tiry38.github.io/velo-center-web).

## So funktioniert es
- **Zentrale** (Büro-PC): liefert dem Fernseher die Inhalte (Port **8833**), hält Programm, Papierkorb und Verlauf.
  Läuft im Hintergrund weiter (Symbol unten rechts), startet mit Windows, verhindert Standby.
- **Bedienplätze** (Büro-PCs): finden die Zentrale automatisch (UDP 8834) und koppeln sich einmalig mit der **PIN**
  (steht an der Zentrale unter „Fernseher“). Ändert sich die IP der Zentrale, ziehen Bedienplätze automatisch nach.
- **Fernseher**: Webbrowser öffnen, `http://<IP der Zentrale>:8833` eingeben, OK = Vollbild. Kein Zusatzgerät nötig.

## Funktionen
- Bilder (werden auf 2560×1440 optimiert), Videos (MP4/H.264 am sichersten), **PDF** und **PowerPoint**
  (eine Folie je Seite; PowerPoint über installiertes PowerPoint, sonst LibreOffice).
- **Live-Showroom** (Knopf „Live-Showroom“): Startseite der Homepage als Fernseher-Version – Laufbänder, Logo, Überschrift,
  Glas-Kreis mit Marken-Wasserzeichen, fallende Blätter; zeigt reihum **nur Angebotsräder** (Angebotspreis, auf Lager, eigenes Foto)
  aus dem Live-Bestand der Homepage (Firestore `bestand/aktuell` + Ausblendungen aus `pub/lager`, wie `admMerge`).
  Die Zentrale holt alle 30 min neu und speichert die Fotos lokal (`src/server/showroom.js`). Ohne Knöpfe/Aufrufe zum Tippen.
- **Showroom komplett** (Standard seit 26.11.2026): Dauer 0 = Showroom-Video einmal ganz von vorn bis Ende, dann der nächste Beitrag (z. B. weiteres Video ohne Ton) – so wechseln sich Videos automatisch ab.
- **Lager-Bilder** (Tiry 27.11.2026): Fotos kommen auch aus dem Block `bilderData` der Live-Seite `/lager/` (wie `bmKey`/`bmApply` der Homepage), nicht nur aus Firestore.
- **Angebots-Hinweis** (Tiry 27.11.2026): unter jedem Angebotspreis „Angebotspreise gelten nicht bei Leasing & 0 % Finanzierung“ (`.dl-hin`).
- **Text-Folien** in 5 Stilen (Herbst, Rot, Dunkel, Hell, Verlauf), `*Wort*` = roter Akzent.
- Je Beitrag: Dauer, „ganzes Video“, Ton, Bild füllen/ganz zeigen, **Zeitplan** (Wochentage, Uhrzeit, Datumsbereich).
- „Jetzt auf dem TV zeigen“, Live-Vorschau, Anzeige was der Fernseher gerade zeigt, Verlauf mit PC-Namen,
  Papierkorb (30 Tage), Uhr/Logo-Einblendung, Überblendungen.

## Entwicklung (Ordner `velo-tv/`)
- `npm test` – Zeitplan, Zentrale (Upload, Sync per SSE, Kopplung, Papierkorb, Neustart), Netzwerksuche.
- Smoke-Test mit Screenshots aller Ansichten und des Fernsehers:
  `VELOTV_DATA_DIR=<tmp> VELOTV_SMOKE_OUT=<tmp> xvfb-run -a -s "-screen 0 1600x1000x24" npx electron . --smoke --no-sandbox --disable-gpu`
- Installer: Workflow `.github/workflows/velo-tv.yml` baut bei Push auf `main` und legt ihn ins Release
  **velo-tv-latest** → https://github.com/Tiry38/downloads/releases/download/velo-tv-latest/Velo-TV-Setup.exe
  Installierte Programme prüfen alle 30 min. Die **Zentrale spielt ein Update selbst ein** (1 min nach dem Download, Neustart ca. 20 s,
  Fernseher lädt von selbst neu); Bedienplätze zeigen „Jetzt neu starten“ bzw. installieren beim Beenden.

## Aufbau
- `src/server/server.js` – Zentrale (nur Node-Bordmittel): REST + Server-Sent-Events, Range-Streaming für Videos, `state.json`.
- `src/server/showroom.js` – Angebote aus dem Homepage-Bestand. `src/player/showroom.js|css` – Showroom-Folie (Bühne 1920×1080).
- `scripts/icon.js` – erzeugt Programm-Symbol (Velocenter-Fahrrad im Fernseher) als SVG/ICO/PNG.
- `src/player/vendor/hg12.js` + `morph.js` – **Original-Motoren der Homepage** (WebGL-Herbstallee mit 3D-Laub + Leistungsregler,
  Rad-Verwandlung „Laub“). Nur Pfade/Pause angepasst – bei Änderungen an der Homepage hier neu übernehmen.
  Text-Kontur (`-webkit-text-stroke` + `paint-order`) nicht verwenden: LG webOS 25 = Chrome 120 zeichnet sie über die Buchstaben.
- `src/server/discovery.js` – automatische Suche im Netz.
- `src/player/` – Fernseher-Player (ES2017, ohne Module, für TV-Browser).
- `src/shared/schedule.js` – Zeitplan-Logik für Player, Steuerung und Tests.
- `src/renderer/` – Steuerung (Vanilla JS, CSP ohne Inline-Skripte). `src/main/` – Electron-Hauptprozess.

## Showroom als Video (flüssig auf jedem Fernseher)
- Fernseher-Browser sind für WebGL-Animationen zu schwach (LG webOS 25 ruckelt schon bei der Homepage). Darum wird der
  Showroom in der Cloud **Bild für Bild mit virtueller Uhr** gerendert: `scripts/showroom-video.js`.
- Workflow `.github/workflows/velo-tv-showroom.yml`: angestoßen **nur bei Änderungen** (Tiry 02.12.2026; der frühere Dauer-Wächter `velo-tv-waechter.yml` lief rund um die Uhr und ist entfernt): Admin „Bestand übernehmen“ + jede Lager-Änderung im Admin, Ende Bilder-Agent, Ende Admin-Chat, dazu täglich 4:41 UTC als Rückfall. Ein/Aus im Admin → Übersicht → „Velo-TV · Showroom-Video“. `--check` speichert einen **Schnappschuss** (Bestand + Bild-Zuordnung), alle Stücke rendern genau diesen Stand (`--schnappschuss`) → kein Abbruch mehr, wenn sich die Homepage während des Baus ändert. Prüfung: (Angebote + Design-Fingerabdruck), nur bei Änderung
  wird gerendert. Hintergrund-Schleife (Herbstallee, 24 s, nahtlos) wird einmal gebaut und als `hintergrund-<hash>.mp4`
  im Release **velo-tv-showroom** wiederverwendet; das Video (`showroom.mp4` + `showroom-video.json`) liegt im selben Release.
  Schleifen-Naht: Der Fernseher spielt das Video in Endlosschleife. Alle durchgehenden Endlos-Animationen (Laufband,
  Halo, Verlauf, Ring) und die Hintergrund-Schleife werden beim Rendern minimal im Tempo angepasst, so dass genau eine
  ganze Zahl Durchläufe in die Videolänge passt – das letzte Bild geht exakt ins erste über, ohne Blende.
  Hintergrund-Zwischenbilder werden dafür aus zwei Nachbarbildern gemischt.
  Verteilter Bau (Tiry 25.11.2026): Job `pruefen` → `hintergrund` (nur falls Schleife fehlt) → `rendern` als Matrix mit bis zu
  20 Rechnern (`--teil k --teile N`, je 2–3 Räder) → `zusammen` (`--zusammen <ordner>`, fügt die Stücke verlustfrei
  aneinander). Alle Stücke prüfen `--version-soll`: Ändert sich der Bestand während des Baus, wird nichts hochgeladen und
  der nächste Lauf (15 min) baut neu. Dauer ca. 20 Minuten statt 3+ Stunden.
- Die Zentrale holt alle 15 min ein neues Video (`showroom.js` → `videoHolen`), der Player spielt es ab und setzt beim
  nächsten Mal an der letzten Stelle fort. Ohne Video: Live-Showroom (HTML/WebGL) als Rückfall.
- Lokal testen: `node scripts/showroom-video.js --hintergrund --out <dir>` und
  `node scripts/showroom-video.js --out <dir> --force --max-slots 3 --hintergrund-datei <dir>/hintergrund.mp4`.

## Fernseher nach Öffnungszeiten (LG webOS)
- `src/server/tvsteuerung.js` (Bibliothek lgtv2, MIT): Kopplung per Netzwerk, Wake-on-LAN, `system/turnOff`,
  `turnOffScreen` (Mittagspause), danach `system.launcher/open` mit der Velo-TV-Adresse. Schaltet nur an Zeitgrenzen.
- Am Fernseher einmalig: Support → IP-Steuerungseinstellungen → Wake on LAN: Ein. Koppeln in Velo-TV unter „Fernseher“.
- **Im Laden getestet (27.11.2026):** Koppeln, „Jetzt an“ aus dem Standby und Automatik 9:00 funktionieren.
- **Länger anlassen** (Tiry 26.11.2026): +30 Min. / +1 Std. / +2 Std. / Beenden unter „Fernseher“ (`/api/tvsteuerung/laenger`, `cfg.bisAn`).
  Im Öffnungsfenster zählt die Verlängerung ab dessen Ende (11:50 + 30 Min. → 12:30). Ist der Fernseher schon aus, geht er sofort an; danach wieder nach Öffnungszeiten.

## Offen
- Genaues LG-Modell prüfen (webOS-Version, Videoformate, Browser-Autostart nach dem Einschalten).
