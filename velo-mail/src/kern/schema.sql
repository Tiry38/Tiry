-- Velo-Mail · Datenmodell (SQLite über node:sqlite, eingebaut in Electron 45 / Node 24 – keine native Zusatz-Bibliothek)
-- Datei liegt NUR lokal: %APPDATA%\Velo-Mail\daten\velomail.sqlite (nie im Git, nie in der Cloud).
-- Zeiten: Millisekunden seit 1970 (UTC) als INTEGER. Adressen immer klein geschrieben + getrimmt (Spalte adresse_norm).
PRAGMA journal_mode = WAL;        -- absturzsicher, Leser blockieren Schreiber nicht
PRAGMA synchronous = FULL;        -- Stromausfall: jeder bestätigte Status-Wechsel ist auf der Platte
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (schluessel TEXT PRIMARY KEY, wert TEXT);   -- schema_version, installiert_am …

-- ───────────── Kontakte & Recht ─────────────
CREATE TABLE IF NOT EXISTS kontakt (
  id              INTEGER PRIMARY KEY,
  adresse         TEXT NOT NULL,                 -- wie geliefert
  adresse_norm    TEXT NOT NULL UNIQUE,          -- lower(trim()) – Dubletten-Schlüssel
  domain          TEXT NOT NULL,                 -- für Anbieter-Mischung
  anbieter_gruppe TEXT NOT NULL,                 -- telekom | gmx_webde | google | microsoft | yahoo | ionos | apple | rest
  kundennummer    TEXT,                          -- Veloport KdNr (Verknüpfung Kundenfahrzeuge)
  anrede TEXT, vorname TEXT, nachname TEXT,
  quelle          TEXT NOT NULL,                 -- veloport | csv | xlsx | vcard | rapidmail | hand
  quelle_datei    TEXT, quelle_datum INTEGER NOT NULL,
  grundlage       TEXT NOT NULL CHECK (grundlage IN ('doi','bestandskunde_7_3_uwg','sonstige','keine')),
  grundlage_datum INTEGER,                       -- Kaufdatum (§ 7 Abs. 3) bzw. Bestätigung (DOI)
  grundlage_beleg TEXT,                          -- z. B. „Rechnung 2025-1234“, „DOI-Klick 03.05.2026“
  tracking_einw   INTEGER NOT NULL DEFAULT 0,    -- § 25 TDDDG: 0 = AUS (Standard)
  tracking_datum  INTEGER,
  status          TEXT NOT NULL DEFAULT 'aktiv' CHECK (status IN ('aktiv','gesperrt','ungueltig')),
  rolle_adresse   INTEGER NOT NULL DEFAULT 0,    -- info@, kontakt@ … (markiert, nicht gesperrt)
  wegwerf         INTEGER NOT NULL DEFAULT 0,
  mx_ok           INTEGER,                       -- NULL = noch nicht geprüft
  weich_fehler    INTEGER NOT NULL DEFAULT 0,    -- 3 → Sperre
  letzte_reaktion INTEGER,                       -- Antwort/Termin/Klick (nur mit Einwilligung) – 12-Monats-Regel
  letzte_werbung  INTEGER,                       -- Frequenz-Bremse
  angelegt INTEGER NOT NULL, geaendert INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_kontakt_kd ON kontakt(kundennummer);

-- Räder je Kunde (Veloport „Kundenfahrzeuge“, Verknüpfung über Kundennummer)
CREATE TABLE IF NOT EXISTS rad (
  id INTEGER PRIMARY KEY,
  kundennummer TEXT NOT NULL, fahrzeug_id TEXT,  -- Veloport FahrzeugID
  marke TEXT, modell TEXT, antrieb TEXT,         -- antrieb: bosch | shimano | yamaha | brose | bafang | … | unbekannt
  kaufdatum INTEGER, letzte_inspektion INTEGER, letzter_werkstattbesuch INTEGER,
  leasing_ende INTEGER,                          -- nur wenn in den Daten vorhanden, nie erfunden
  UNIQUE(kundennummer, fahrzeug_id)
);

-- SPERRLISTE – gewinnt IMMER (auch gegen jeden Neu-Import). Schlüssel = Adresse ODER Kundennummer.
CREATE TABLE IF NOT EXISTS sperre (
  schluessel TEXT PRIMARY KEY,                   -- 'mail:<adresse_norm>' | 'kd:<kundennummer>'
  grund      TEXT NOT NULL CHECK (grund IN ('abmeldung','widerspruch_7_3','harter_bounce','weiche_bounces_3','beschwerde','hand','ki_zentrale')),
  quelle     TEXT NOT NULL,                      -- list-unsubscribe-post | list-unsubscribe-mailto | link | imap-antwort | webhook:<weg> | ki-zentrale | hand
  seit       INTEGER NOT NULL,
  aufgehoben INTEGER,                            -- nur von Hand durch Tiry, mit Datum (Nachweis bleibt)
  notiz      TEXT
);

-- ───────────── Versandwege (Turbo-Fächer) ─────────────
-- Zugangsdaten stehen NICHT hier, sondern verschlüsselt (Electron safeStorage/DPAPI) in geheim.bin, Schlüssel = weg.id
CREATE TABLE IF NOT EXISTS weg (
  id          TEXT PRIMARY KEY,                  -- 'ionos:news1' | 'brevo' | 'mailjet' | 'resend' | 'mailgun' | 'test:1'
  art         TEXT NOT NULL CHECK (art IN ('ionos_postfach','dienst_smtp','dienst_api','test_smtp')),
  anzeige     TEXT NOT NULL,                     -- „Postfach news1“
  host TEXT, port INTEGER, sicherheit TEXT,      -- nicht geheim
  benutzer    TEXT,                              -- nicht geheim (Login-Adresse)
  absender    TEXT NOT NULL,                     -- From (info@velo-center.de), NIE Versand über info@ selbst
  angelegt_am INTEGER,                           -- Alter → IONOS-Altersstufe (von Tiry bestätigt, falls nicht ermittelbar)
  limits_json TEXT NOT NULL,                     -- {"stunde":500,"tag":null,"monat":null,"quelle":"…","geprueft":…}
  aktiv       INTEGER NOT NULL DEFAULT 1,
  gesund      TEXT NOT NULL DEFAULT 'unbekannt' CHECK (gesund IN ('unbekannt','ok','pausiert','defekt')),
  gesund_grund TEXT, gesund_geprueft INTEGER,
  pause_bis   INTEGER                            -- nach 4xx/450
);
-- Jede Annahme durch einen Weg = eine Zeile → rollierende Zählung pro Stunde/Tag/Monat (auch Testmails zählen!)
CREATE TABLE IF NOT EXISTS weg_nutzung (
  id INTEGER PRIMARY KEY, weg_id TEXT NOT NULL REFERENCES weg(id), zeit INTEGER NOT NULL, art TEXT NOT NULL DEFAULT 'kampagne'
);
CREATE INDEX IF NOT EXISTS ix_nutzung ON weg_nutzung(weg_id, zeit);

-- ───────────── Kampagnen & Zustellung ─────────────
CREATE TABLE IF NOT EXISTS kampagne (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL, kennung TEXT NOT NULL,     -- ?k=jan27 (ohne Personenbezug)
  typ TEXT NOT NULL,                             -- monat | aktion | inspektion | rad_geburtstag | saisonstart | raeumung | einzel_rad | termin | serie:<id>
  betreff TEXT NOT NULL, betreff_b TEXT,         -- Betreff-Duell
  preheader TEXT, absender_name TEXT NOT NULL, absender TEXT NOT NULL, antwort_an TEXT,
  html_pfad TEXT NOT NULL, text_pfad TEXT NOT NULL,  -- gerenderte Mail (lokal)
  status TEXT NOT NULL CHECK (status IN ('entwurf','freigabe_korb','bereit','laeuft','pausiert','abgebrochen','fertig')),
  freigegeben_von TEXT, freigegeben_am INTEGER,  -- nur Tiry im Programm, Eingabe „SENDEN“
  vorhersage_min REAL, start INTEGER, ende INTEGER,
  angelegt INTEGER NOT NULL
);

-- Herzstück: genau EINE Mail je Empfänger und Kampagne (UNIQUE), Status-Automat absturzsicher
--   wartet → unterwegs → angenommen | fehler_weich (→ wartet, anderer Weg) | fehler_hart | gesperrt_uebersprungen
--   „unterwegs“ nach Absturz = UNKLAR: Server hat evtl. angenommen → nie automatisch neu, sondern Prüfung (Weg-Protokoll/IMAP „Gesendet“) bzw. Tiry fragt
CREATE TABLE IF NOT EXISTS zustellung (
  id INTEGER PRIMARY KEY,
  kampagne_id INTEGER NOT NULL REFERENCES kampagne(id),
  kontakt_id  INTEGER NOT NULL REFERENCES kontakt(id),
  variante    TEXT NOT NULL DEFAULT 'a',         -- a | b | kontrolle (10 % Kontrollgruppe, bekommt nichts)
  status      TEXT NOT NULL DEFAULT 'wartet' CHECK (status IN ('wartet','unterwegs','angenommen','fehler_weich','fehler_hart','gesperrt_uebersprungen','kontrolle','unklar')),
  weg_id      TEXT REFERENCES weg(id),
  message_id  TEXT UNIQUE,                       -- <kampagne.kontakt.zufall@velo-center.de>, VOR dem Senden vergeben
  versuche    INTEGER NOT NULL DEFAULT 0,
  reihenfolge INTEGER NOT NULL,                  -- Anbieter-Mischung (vorab berechnet)
  letzte_antwort TEXT,                           -- SMTP-Code/Text (ohne Zugangsdaten)
  geaendert   INTEGER NOT NULL,
  UNIQUE(kampagne_id, kontakt_id)
);
CREATE INDEX IF NOT EXISTS ix_zust_status ON zustellung(kampagne_id, status, reihenfolge);

-- Versandprotokoll (Nachweis) – nur anhängen, nie ändern
CREATE TABLE IF NOT EXISTS protokoll (
  id INTEGER PRIMARY KEY, zeit INTEGER NOT NULL, kampagne_id INTEGER, ebene TEXT NOT NULL, bereich TEXT NOT NULL, text TEXT NOT NULL, daten_json TEXT
);

-- Freigabe-Korb der Automatik-Serien (Serien legen NUR hier ab, senden nie selbst)
CREATE TABLE IF NOT EXISTS korb (
  id INTEGER PRIMARY KEY, serie TEXT NOT NULL, kontakt_id INTEGER REFERENCES kontakt(id), rad_id INTEGER REFERENCES rad(id),
  grund TEXT NOT NULL, vorschlag_am INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen','freigegeben','verworfen','versendet')),
  kampagne_id INTEGER REFERENCES kampagne(id)
);

-- Rückläufer/Antworten aus IMAP (info@ NUR lesend) und Webhooks → Vorschläge, Tiry bestätigt
CREATE TABLE IF NOT EXISTS eingang (
  id INTEGER PRIMARY KEY, quelle TEXT NOT NULL, uid TEXT, zeit INTEGER NOT NULL,
  art TEXT NOT NULL CHECK (art IN ('bounce_hart','bounce_weich','abmelde_wunsch','beschwerde','kundenfrage','sonstiges')),
  adresse_norm TEXT, auszug TEXT, erledigt INTEGER NOT NULL DEFAULT 0,
  UNIQUE(quelle, uid)
);
