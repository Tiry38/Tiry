# Velo-Mail · Bauplan (Entwickler-Dokument, Stand 29.11.2026)

Alles für Tiry steckt später IN der App. Diese Datei ist nur für die Entwicklung.

## Architektur
- **Electron 45** (wie Velo-TV), Windows x64, NSIS-Installer, Auto-Update signiert (Ablauf nach `ausliefern.yml` der KI-Zentrale).
- **Hauptprozess** (`src/main/`): Datenbank, Versand-Motor, IMAP, Ordner-Beobachtung, Geheimnisse (safeStorage/DPAPI), Strom-Sperre
  (`powerSaveBlocker.start('prevent-app-suspension')` während des Versands).
- **Kern** (`src/kern/`, reines Node, ohne Electron testbar): `schema.sql`, `fächer.js` (Steuermodul), `kontingent.js`,
  `smtp.js` (Weiterentwicklung von `smtp.js` der KI-Zentrale inkl. `smtpSicherheit()`, + eigene Header, Message-ID vorab),
  `import/` (CSV, XLSX, vCard, Veloport), `sperre.js`, `bounce.js`, `dns.js`, `mime.js`.
- **Oberfläche** (`src/ui/`): Allee-Konzept (Etappe 8), bis dahin schlichte funktionale Stationen ohne Verbotsliste-Elemente.
- **Daten**: `%APPDATA%\Velo-Mail\daten\velomail.sqlite` (WAL, synchronous=FULL), Geheimnisse `geheim.bin` (safeStorage).
  Nie im Git, nie in der Cloud. Umzug: Sicherungsdatei ohne Geheimnisse.
- **KI-Zentrale nur lesen**: `%APPDATA%\Velocenter KI-Zentrale\store\stand.json` → `settings` (nicht geheime SMTP-Werte, vpOrdner),
  `inspNein` (Widersprüche → Sperre `ki_zentrale`), `mailBad` (Rückläufer), `inspSent` (Frequenz-Bremse). `store\customers.json`,
  `vehicles.json`. Verschlüsselte Felder werden NIE gelesen.
- **Keine Python-Abhängigkeit**: Bau-Kette `werkzeug-v3/` (slice.py, kmpal.py, build4.py) wird nach JS portiert
  (Electron-Offscreen-Rendering + JS-GIF-Encoder). Abhängigkeit für GIF/Bild noch zu entscheiden (Tiry-Freigabe, Etappe 3).

## Turbo-Fächer (Etappe 2)
1. Kampagne „bereit“ → alle Empfänger als `zustellung(wartet)` mit vorab berechneter `reihenfolge` (Anbieter-Mischung: Runden-Prinzip
   über die Gruppen telekom / gmx_webde / google / microsoft / yahoo / ionos / apple / rest, proportional zur Gruppengröße).
2. Je Weg ein Arbeiter. Vor jeder Mail: Kontingent rollierend prüfen (`weg_nutzung` letzte 60 Min / 24 h / 30 Tage) + Gleichmaß
   (Abstand = 3600 s / Stundenlimit, mit Zufall ±20 %).
3. Zeile atomar `wartet → unterwegs` (UPDATE … WHERE status='wartet' RETURNING), Message-ID fest, dann SMTP.
4. Antwort 250 → `angenommen` + `weg_nutzung`. 450/421/4xx → Weg `pausiert` (pause_bis), Zeile zurück auf `wartet` (andere Wege übernehmen).
   5xx Empfänger (5.1.x, 5.2.1) → `fehler_hart` + Sperre. 5.7.x → `fehler_hart` ohne Sperre, Weg-Fehlerzähler.
   Fehlerhäufung (z. B. 5 Fehler in 20 Versuchen) → Weg `defekt`, Meldung mit „So beheben“.
5. Absturz: beim Start `unterwegs` → `unklar` (Nachricht evtl. angenommen). Nie automatisch neu senden: Abgleich über den
   „Gesendet“-Ordner des Postfachs per IMAP (Message-ID suchen, nur lesend) → gefunden = `angenommen`, nicht gefunden = `wartet`.
   Weil IONOS gesendete SMTP-Mails nicht automatisch in „Gesendet“ legt (prüfen!), Alternative: Zeitfenster sehr kurz halten und
   unklare Fälle Tiry zeigen. → Test „Absturz setzt exakt fort, keine Doppel-Mail“.
6. Vorhersage = Σ Restempfänger ÷ Σ verfügbare Raten (zeitabhängig, inkl. Altersstufen-Wechsel), Live-Uhr aus echter Rate.

## Etappen
1. ✅ Plan, Datenmodell, Tarif-Prüfung (`PRUEFUNG-TARIFE.md`) – 29.11.2026
2. Turbo-Fächer + Sperrliste + Empfänger-Import + Lasttest gegen lokale Test-SMTP-Server (in Node, kein Versand nach außen)
3. Vorlagen-Modul (Dezember pixelgleich) + Vorschau
4. Einrichtungs-Fahrt, Bündel-Assistent, DNS (IONOS-API), Selbstheilung, Installer/Auto-Update → **ab hier im Laden nutzbar**
5. Format-Wandler · 6. Hammerfunktionen 1–6, 9–11 · 7. Erklär-System (`texte.js` + Test) · 8. Allee-Design + Signatur-Moment ·
9. Hammerfunktionen 7, 8, 12, 13

## Zeitplan gegen den Januar-Termin
- Postfächer am 30.11.2026 angelegt → volles Tempo 500/h ab 31.12.2026.
- Etappe 2–4 bis ca. 20.12.2026, Laden-Test mit Probe an Tirys Adresse ab ~21.12. (Postfächer dann 21 Tage: 400/h → 6 × 400 = 2.400/h).
- Januar-Newsletter frühestens ab 31.12.2026 mit vollem Tempo; 4.–8. Januar realistisch.
