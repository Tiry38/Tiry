// Der Aufräumer im Handy: derselbe Kern wie am PC (src/core/service.ts), mit eigener Datenbank auf dem Handy.
// Läuft, solange die App offen ist. Stellt dieselben Aufrufe bereit wie das PC-Programm (für die Aufräumer-Seite).
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';
import { Postfach } from '../src/core/postfach';
import { KATEGORIE_NAME } from '../src/core/types';
import type { GmailPort } from '../src/core/gmail';
import { oeffneHandyDb } from './sqlSpeicher';
import { STAND_BETREFF, standLesen } from '../src/core/stand';
import { pcImport, handyExport, handyHochgeladen, spaeterHochladen, datenNachricht, PC_DATEN, HANDY_DATEN, type PcDaten } from '../src/core/abgleich';

type Hoerer = (kanal: string, daten: unknown) => void;

export interface HandyKern {
  db: Speicher; dienst: Aufraeumer; postfach: Postfach;
  rufe(name: string, ...args: any[]): Promise<any>;
  auf(f: Hoerer): () => void;
  /** Datenbank sofort sichern (vor dem Seitenwechsel). */
  sichern(): Promise<void>;
}

let kern: Promise<HandyKern> | null = null;

export function handyKern(gmail: GmailPort, opt: { hintergrund?: boolean } = {}): Promise<HandyKern> {
  if (!kern) kern = baue(gmail, opt);
  return kern;
}

async function baue(gmail: GmailPort, opt: { hintergrund?: boolean }): Promise<HandyKern> {
  const roh = await oeffneHandyDb();
  const db = new Speicher(roh);
  // Gmail-Regeln trägt nur der PC ein (sonst entstünden sie doppelt) – am Handy nie fragen
  db.set('filterGefragt', true);
  if (db.einstellungen().filterExportFreigegeben) db.speichereEinstellungen({ filterExportFreigegeben: false });

  // Abmelden per One-Click (RFC 8058): im Browser nur „blind“ möglich (no-cors) – Antwort ist nicht lesbar
  const post = async (url: string, body: string) => { await fetch(url, { method: 'POST', mode: 'no-cors', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); return { status: 200 }; };
  const dienst = new Aufraeumer({ gmail, db, post } as any);
  dienst.ohneGmailRegeln = true;
  const postfach = new Postfach(gmail, (id) => (db.db.prepare('SELECT kategorie FROM protokoll WHERE mail_id = ? ORDER BY id DESC LIMIT 1').get(id) as any)?.kategorie ?? null, () => dienst.email || 'ich');
  postfach.platz = (b) => db.platzMerken(b);
  postfach.nachAktion = (vorher, a) => void dienst.lerneAusAktion(vorher, a).catch(() => {});

  // Zahlen: frischer PC-Stand (≤ 90 s) hat Vorrang – so stimmen Handy und PC sofort überein
  const pcZahlen = () => { const f = dienst.fern; return f && f.von !== 'handy' && Date.now() - f.zeit < 90_000 ? { ...db.statistik(), ...f.statistik } : db.statistik(); };
  const hoerer = new Set<Hoerer>();
  const sende = (k: string, d: unknown) => { for (const f of hoerer) { try { f(k, d); } catch { /* egal */ } } };
  const logZeilen: string[] = [];
  for (const k of ['aktion', 'status', 'altbestand', 'frage', 'postfach', 'entruempeln', 'einordnen']) dienst.on(k, (d: unknown) => sende(k, d));
  dienst.on('log', (s: string) => { logZeilen.push(s); if (logZeilen.length > 300) logZeilen.shift(); sende('log', s); });

  const API: Record<string, (...a: any[]) => any> = {
    updateStand: () => ({ stand: 'aus', version: 'Handy' }), updateJetzt: () => {}, updateSuchen: () => {},
    zustand: () => ({
      demo: false, handy: true, credentials: true, angemeldet: true,
      status: dienst.statusInfo(), statistik: pcZahlen(), einstellungen: db.einstellungen(),
      altbestand: dienst.zurAnzeige('altbestand'), einordnen: dienst.zurAnzeige('einordnen'), einordnenRueck: !!db.get('einordnenLetzter', null), entruempeln: dienst.zurAnzeige('entruempeln'), entruempelnRueck: !!db.get('entruempelnLetzter', null),
      autoFilter: 0, kontakte: db.anzahlKontakte(), ki: { schluessel: false, ausgegebenEuro: 0 }, autostart: false, kategorien: KATEGORIE_NAME, drive: false,
    }),
    protokoll: (f) => db.protokoll(f ?? {}),
    zuPruefen: () => db.zuPruefen(),
    googleBremse: () => dienst.googleBremse(),
    entscheide: (id, wahl) => dienst.entscheide(id, wahl),
    alleWieVorgeschlagen: () => dienst.alleWieVorgeschlagen(),
    absender: () => db.topAbsender(60),
    absenderAktion: (a, akt) => dienst.absenderAktion(a, akt),
    regeln: () => ({ regeln: db.regeln(), kandidaten: [] }),
    regelSchalten: async (id, an) => { const r = await dienst.regelSchalten(id, an); zumPc.planen(); return r; },
    regelLoeschen: async (id) => { const r = await dienst.regelLoeschen(id); zumPc.planen(); return r; },
    pfGelernt: async (vorher, a) => { await dienst.lerneAusAktion(vorher, a); zumPc.planen(); },
    gedaechtnis: () => dienst.gedaechtnisUebersicht(),
    gedaechtnisVergessen: (wer, art) => dienst.gedaechtnisVergessen(wer, art),
    regelAnlegen: (art, feld, wert, kat) => { db.regelMerken(art, feld, wert, kat ?? null); zumPc.planen(); },
    speichereEinstellungen: (teil) => { const neu = db.speichereEinstellungen(teil); if ('intervallSek' in teil) dienst.neuPlanen(); zumPc.planen(); return neu; },
    scharfSchalten: () => dienst.scharfSchalten(),
    trockenlaufWieder: () => dienst.trockenlaufWieder(),
    einordnenVorschau: () => dienst.einordnenVorschau(),
    einordnenStarten: () => dienst.einordnenStarten(),
    allesEinordnen: () => dienst.allesEinordnen(),
    einordnenRueckgaengig: () => dienst.einordnenRueckgaengig(),
    entruempelnVorschau: () => dienst.entruempelnVorschau(),
    entruempelnStarten: () => dienst.entruempelnStarten(),
    entruempelnRueckgaengig: () => dienst.entruempelnRueckgaengig(),
    autoFilterAus: () => 0,
    filterFreigeben: () => ({ angelegt: 0, wartet: 0, frage: false }),
    rueckgaengig: (id) => dienst.rueckgaengig(id),
    durchlaufRueckgaengig: (lauf) => dienst.durchlaufRueckgaengig(lauf),
    altbestandVorschau: () => dienst.altbestandVorschau(),
    altbestandStarten: () => dienst.altbestandStarten(),
    jetztPruefen: () => dienst.tick(),
    log: () => logZeilen.slice(-200),
    ordnerListe: () => dienst.ordnerListe(),
    ordnerSchalten: (basis, an) => dienst.ordnerSchalten(basis, an),
    credentialsWaehlen: () => false, anmelden: () => true, driveBereit: () => false, driveTest: () => ({ ok: false, schritt: 0, grund: 'Am Handy nicht nötig.' }),
    // Postfach (für die Aufräumer-Karte und Zähler)
    pfOrdner: () => postfach.ordner(),
    pfListe: (o, s, t) => postfach.liste(o, s ?? '', t ?? undefined),
    pfAktion: (ids, a) => postfach.aktion(ids, a),
    pfSpamLeeren: () => postfach.spamLeeren(),
    pfPapierkorbLeeren: () => postfach.papierkorbLeeren(),
    pfRueckgaengig: () => postfach.rueckgaengig(),
    pfVorladen: (ids) => postfach.vorladen(ids),
  };

  // Abgleich mit dem PC: beim Öffnen und alle 3 Minuten PC-Daten holen; eigene Änderungen kurz nach jeder Aktion zurückschicken.
  // Hochladen gebündelt (8 s nach der letzten Aktion) – aber vor dem PC-Stand, beim Sichern und im Hintergrund sofort.
  const zumPc = spaeterHochladen(async () => {
    try {
      const d = handyExport(db); if (!d || !gmail.standSpeichern) return;
      db.set('handyDatenEntwurf', await gmail.standSpeichern(datenNachricht(HANDY_DATEN, dienst.email || 'ich', JSON.stringify(d)), db.get<string | null>('handyDatenEntwurf', null)));
      handyHochgeladen(db, d);
    } catch (e) { dienst.log(`Abgleich zum PC: ${(e as Error).message}`); }
  }, 8000);
  const vomPc = async () => {
    try {
      await zumPc.jetzt();   // wartende Handy-Änderungen erst sicher in Gmail ablegen
      const t = await gmail.entwurfDatei?.(PC_DATEN); if (!t) return;
      if (pcImport(db, JSON.parse(t) as PcDaten)) { db.set('regelnBeiImport', (db.db.prepare('SELECT COUNT(*) c FROM regeln').get() as any).c); await roh.speichernJetzt(); sende('abgleich', null); sende('status', dienst.statusInfo()); }
    } catch (e) { dienst.log(`Abgleich vom PC: ${(e as Error).message}`); }
  };
  dienst.on('aktion', () => zumPc.planen());
  // App geht in den Hintergrund (Wechsel zu anderer App, Bildschirm aus): wartenden Upload sofort ausführen und sichern
  const sichern = async () => { await zumPc.jetzt(); await roh.speichernJetzt(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sichern().catch(() => {}); });
  // Live-Abgleich: alle 2 s den PC-Stand lesen, solange die App sichtbar ist; bei neuen Zahlen/Aktionen Ansicht auffrischen
  let letzteFern = '';
  dienst.on('fern', (s: any) => {
    const k = JSON.stringify([s.statistik, s.letzte?.[0]?.zeit, s.status]);
    if (k !== letzteFern) { letzteFern = k; sende('abgleich', null); }
  });
  // (im Hintergrund der Hauptansicht liest app.ts den PC-Stand schon selbst – nicht doppelt abfragen)
  if (!opt.hintergrund) { setInterval(() => { if (document.visibilityState === 'visible') void dienst.fernLesen().catch(() => {}); }, 2000); void dienst.fernLesen().catch(() => {}); }
  await vomPc();
  setInterval(() => void vomPc(), 3 * 60_000);

  // Räumt der PC gerade auf (Stand jünger als 10 Min.)? Dann übernimmt das Handy nur seine Daten und räumt nicht doppelt auf –
  // das spart Googles Anfrage-Grenze. Ist der PC aus, räumt das Handy selbst auf. Alle 3 Min. neu prüfen.
  const pcAktiv = async () => {
    try { const t = await gmail.standText?.(STAND_BETREFF); const s = t ? standLesen(t) : null; return !!s && Date.now() - s.zeit < 10 * 60_000; } catch { return false; }
  };
  let laeuft = false;
  const pruefePc = async () => {
    const pc = await pcAktiv();
    if (pc && laeuft) { dienst.stoppen(); laeuft = false; dienst.log('PC räumt auf – das Handy pausiert.'); }
    else if (!pc && !laeuft) { laeuft = true; void dienst.starten(); }
  };
  // Auch auf der Aufräumer-Seite nicht doppelt aufräumen, wenn der PC es schon tut (sonst verbrauchen beide Googles Kontingent).
  // Die Knöpfe gehen trotzdem sofort – sie brauchen den laufenden Durchgang nicht, nur die Adresse.
  await pruefePc();
  if (!laeuft) { try { dienst.email = (await gmail.profil()).email; } catch { /* egal */ } }
  setInterval(() => void pruefePc(), 60_000);
  return {
    db, dienst, postfach,
    async rufe(name, ...args) { const f = API[name]; if (!f) throw new Error(`Am Handy nicht verfügbar: ${name}`); return f(...args); },
    auf(f) { hoerer.add(f); return () => hoerer.delete(f); },
    sichern: async () => { await zumPc.jetzt(); await roh.speichernJetzt(); },
  };
}
