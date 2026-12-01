// Abgleich PC ⇄ Handy über dein Gmail (je ein Entwurf mit Datei-Anhang – kein fremder Server):
//  - PC → Handy: Verlauf, Regeln, Absender, Kontakte, „Du entscheidest“, Einstellungen, Statistik.
//    Das Handy übernimmt das als Grundlage und sieht damit alles, was der PC schon aufgeräumt hat.
//  - Handy → PC: was am Handy neu passiert ist (Verlauf, Regeln samt Ein/Aus/Löschen, Entscheidungen, Rückgängig,
//    Einstellungen) – der PC fügt es ein und bestätigt es im nächsten PC-Stand (handyStand).
import { beobachte, leer, type MailMerkmale, type Gedaechtnis } from './gedaechtnis';
import type { Speicher } from './db';
import { bytesZuBase64 } from './mime';

export const PC_DATEN = "Tiry's Mails · Daten vom PC (bitte nicht löschen)";
export const HANDY_DATEN = "Tiry's Mails · Daten vom Handy (bitte nicht löschen)";

type Zeile = Record<string, unknown>;
// Alle Zusatzfelder sind optional: ein älterer PC bzw. ein älteres Handy schreibt/liest daten.json weiter ohne sie.
export interface PcDaten {
  v: 1; zeit: number; protokoll: Zeile[]; regeln: Zeile[]; absender: Zeile[]; kontakte: Zeile[]; pruefen: Zeile[]; verarbeitet: Zeile[];
  kv: Record<string, unknown>;
  /** Zeitstempel (Handy-Uhr) der letzten Handy-Daten, die der PC übernommen hat – Bestätigung fürs Handy. */
  handyStand?: number;
  /** Änderungszeit je Einstellungs-Feld am PC (neuere Seite gewinnt). */
  einstellungenFelder?: Record<string, number>;
}
/** Am Handy Gelerntes (Verschieben in/aus Ordnern) – der PC übernimmt es in sein Ordner-Gedächtnis. */
export interface GelerntEreignis { m: MailMerkmale; ordner: string | null; aus?: string; zeit: number }
/** Regel am Handy angelegt/gelernt/ein- oder ausgeschaltet (mit Zeitpunkt). */
export interface RegelStand { art: string; feld: string; wert: string; aktiv: number; zeit: number }
/** Regel am Handy gelöscht. */
export interface RegelWeg { art: string; feld: string; wert: string; zeit: number }
/** „Rückgängig“ am Handy – auch für Einträge, die vom PC stammen. */
export interface RueckgaengigMarke { mail_id: string; zeit: number; durchlauf?: string; rueckgaengig: number }
export interface HandyDaten {
  v: 1; zeit: number; protokoll: Zeile[]; regeln: Zeile[]; pruefen: Zeile[]; verarbeitet: Zeile[]; gelernt?: GelerntEreignis[];
  regelStand?: RegelStand[]; regelWeg?: RegelWeg[]; rueckgaengig?: RueckgaengigMarke[];
  /** Am Handy geänderte Einstellungen: Feld → Wert + Änderungszeit. */
  einstellungen?: Record<string, { wert: unknown; zeit: number }>;
}

/** Einstellungen & Zähler, die das Handy vom PC übernimmt (nicht: historyId, Entwurf-IDs, Probelauf-Zustand des Handys …). */
const KV_VOM_PC = ['einstellungen', 'platz', 'autoFilter', 'ordnerAus', 'kontakteStand', 'kiVerbrauch', 'ordnerGedaechtnis'];
/** Einstellungen, die jedes Gerät für sich hat (Probelauf, Gmail-Regeln-Freigabe) – werden nie abgeglichen. */
const NUR_GERAET = ['trockenlauf', 'trockenlaufSeit', 'filterExportFreigegeben'];

const alle = (db: Speicher, sql: string, ...a: unknown[]) => db.db.prepare(sql).all(...a) as Zeile[];
const schluessel = (r: { art?: unknown; feld?: unknown; wert?: unknown }) => `${r.art}|${r.feld}|${r.wert}`;

function einfuegen(db: Speicher, tabelle: string, zeilen: Zeile[], art: 'INSERT OR REPLACE' | 'INSERT OR IGNORE' = 'INSERT OR REPLACE') {
  if (!zeilen.length) return;
  const spalten = Object.keys(zeilen[0]);
  const st = db.db.prepare(`${art} INTO ${tabelle}(${spalten.join(',')}) VALUES(${spalten.map(() => '?').join(',')})`);
  for (const z of zeilen) st.run(...spalten.map((s) => (z[s] === undefined ? null : z[s])));
}

// ---------------- PC → Handy ----------------
export function pcExport(db: Speicher, jetzt = Date.now()): PcDaten {
  const kv: Record<string, unknown> = {};
  for (const k of KV_VOM_PC) { const v = db.get<unknown>(k, undefined); if (v !== undefined) kv[k] = v; }
  return {
    v: 1, zeit: jetzt,
    protokoll: alle(db, 'SELECT * FROM protokoll ORDER BY id DESC LIMIT 6000'),
    regeln: alle(db, 'SELECT * FROM regeln'),
    absender: alle(db, 'SELECT * FROM absender ORDER BY anzahl DESC LIMIT 4000'),
    kontakte: alle(db, 'SELECT * FROM kontakte'),
    pruefen: alle(db, 'SELECT * FROM pruefen ORDER BY zeit DESC LIMIT 3000'),
    verarbeitet: alle(db, 'SELECT * FROM verarbeitet ORDER BY zeit DESC LIMIT 60000'),
    kv,
    handyStand: db.get<number>('handyStand', 0),
    einstellungenFelder: db.get<Record<string, number>>('einstellungenFelder', {}),
  };
}

/** Kennzahl, ob sich am PC etwas geändert hat (dann neuer Export). Enthält auch die Bestätigung fürs Handy. */
export function pcFingerabdruck(db: Speicher): string {
  const n = (sql: string) => JSON.stringify(db.db.prepare(sql).get());
  return [n('SELECT MAX(id) m, COUNT(*) c FROM protokoll'), n('SELECT COUNT(*) c, SUM(bestaetigt) b, SUM(aktiv) a FROM regeln'),
    n('SELECT COUNT(*) c FROM pruefen WHERE erledigt IS NULL'), JSON.stringify(db.get('einstellungen', null)), n('SELECT COUNT(*) c FROM kontakte'), String(JSON.stringify(db.get('ordnerGedaechtnis', null)).length),
    n('SELECT COUNT(*) c FROM protokoll WHERE rueckgaengig IS NOT NULL'), String(db.get<number>('handyStand', 0))].join('|');
}

/** Bis zu welchem Zeitpunkt (Handy-Uhr) der PC die Handy-Änderungen sicher hat. Alles danach ist „noch nicht beim PC“. */
function bestaetigtBis(db: Speicher): number { return db.get<number>('bestaetigtBis', db.get<number>('pcStand', 0)); }

/** Was am Handy seit `seit` geändert wurde und noch zum PC muss (ohne Verlauf – der hängt an pcMaxId). */
function offeneAenderungen(db: Speicher, seit: number) {
  const zeiten = db.regelZeiten();
  const regelnAlle = alle(db, 'SELECT art, feld, wert, kategorie, aktiv, bestaetigt, erstellt FROM regeln');
  const felder = db.get<Record<string, number>>('einstellungenFelder', {});
  const e = db.einstellungen() as unknown as Record<string, unknown>;
  const einstellungen: Record<string, { wert: unknown; zeit: number }> = {};
  for (const [f, z] of Object.entries(felder)) if (z > seit && !NUR_GERAET.includes(f) && f in e) einstellungen[f] = { wert: e[f], zeit: z };
  return {
    pruefen: alle(db, 'SELECT * FROM pruefen WHERE erledigt IS NOT NULL AND erledigt > ?', seit),
    verarbeitet: alle(db, 'SELECT * FROM verarbeitet WHERE zeit > ?', seit),
    // nur am Handy selbst angelegte/geänderte Regeln (regelZeiten) – nicht vom PC übernommene (deren „erstellt“ trägt die PC-Zeit)
    regeln: regelnAlle.filter((r) => (zeiten[schluessel(r)] ?? 0) > seit),
    regelStand: regelnAlle.filter((r) => (zeiten[schluessel(r)] ?? 0) > seit)
      .map((r) => ({ art: String(r.art), feld: String(r.feld), wert: String(r.wert), aktiv: Number(r.aktiv), zeit: zeiten[schluessel(r)] })),
    regelWeg: db.regelnGeloescht().filter((w) => w.zeit > seit),
    rueckgaengig: alle(db, 'SELECT mail_id, zeit, durchlauf, rueckgaengig FROM protokoll WHERE rueckgaengig IS NOT NULL AND rueckgaengig > ?', seit) as unknown as RueckgaengigMarke[],
    einstellungen,
  };
}

/** Handy übernimmt den PC-Stand. Alles, was am Handy entstand und noch nicht beim PC ist, bleibt erhalten und wird wieder eingespielt. */
export function pcImport(db: Speicher, d: PcDaten) {
  const vorher = db.get<number>('pcStand', 0);
  if (d.zeit <= vorher) return false;
  // Bestätigung: ein neuer PC meldet zurück, welche Handy-Daten er schon hat. Ein älterer PC nicht – dann gilt das zuletzt
  // Hochgeladene als angekommen, wenn der PC-Stand deutlich (1 Min.) danach entstand (der PC übernimmt erst, dann legt er ab).
  const bis = typeof d.handyStand === 'number' ? Math.max(bestaetigtBis(db), d.handyStand)
    : Math.max(bestaetigtBis(db), Math.min(db.get<number>('hochgeladenBis', 0), d.zeit - 60_000));
  const offen = offeneAenderungen(db, bis);
  // eigene Verlaufseinträge des Handys (nach dem letzten PC-Stand angelegt) – egal, ob älter oder neuer als der PC-Stand
  const eigene = alle(db, 'SELECT * FROM protokoll WHERE id > ?', db.get<number>('pcMaxId', 0));
  const handyEinst = db.einstellungen() as unknown as Record<string, unknown>;
  const handyFelder = db.get<Record<string, number>>('einstellungenFelder', {});
  let pcMaxId = 0;
  db.db.exec('BEGIN');
  try {
    for (const t of ['protokoll', 'regeln', 'absender', 'kontakte', 'pruefen', 'verarbeitet']) db.db.exec(`DELETE FROM ${t}`);
    einfuegen(db, 'protokoll', d.protokoll); einfuegen(db, 'regeln', d.regeln); einfuegen(db, 'absender', d.absender);
    einfuegen(db, 'kontakte', d.kontakte); einfuegen(db, 'pruefen', d.pruefen); einfuegen(db, 'verarbeitet', d.verarbeitet);
    // Grenze VOR dem Wiederanhängen merken – sonst gälten die eigenen Einträge als „vom PC“ und gingen nie hinüber
    pcMaxId = (db.db.prepare('SELECT MAX(id) m FROM protokoll').get() as any)?.m ?? 0;
    // eigene Handy-Einträge wieder anhängen (neue IDs) – außer der PC hat sie schon
    const vorhanden = db.db.prepare('SELECT 1 FROM protokoll WHERE mail_id = ? AND zeit = ? AND durchlauf = ?');
    einfuegen(db, 'protokoll', eigene.filter((z) => !vorhanden.get(z.mail_id, z.zeit, z.durchlauf)).map(({ id: _id, ...rest }) => rest), 'INSERT OR IGNORE');
    wiedereinspielen(db, offen);
    db.db.exec('COMMIT');
  } catch (e) { db.db.exec('ROLLBACK'); throw e; }
  for (const [k, v] of Object.entries(d.kv)) {
    if (k === 'einstellungen') {
      // Probelauf-Zustand und Gmail-Regeln-Freigabe bleiben Sache des Handys; am Handy neuer geänderte Felder auch
      const pcFelder = d.einstellungenFelder ?? {};
      const neu: Record<string, unknown> = { ...(v as object), trockenlauf: handyEinst.trockenlauf, trockenlaufSeit: handyEinst.trockenlaufSeit, filterExportFreigegeben: false };
      const felder: Record<string, number> = { ...handyFelder };
      for (const [f, z] of Object.entries(handyFelder)) {
        if (NUR_GERAET.includes(f)) continue;
        // älterer PC ohne Feldzeiten: Handy-Änderung zählt, wenn sie nach dem PC-Stand entstand
        if (z > (d.einstellungenFelder ? (pcFelder[f] ?? 0) : d.zeit)) neu[f] = handyEinst[f];
        else if (pcFelder[f] !== undefined) felder[f] = pcFelder[f];
      }
      for (const [f, z] of Object.entries(pcFelder)) if (!(f in handyFelder) && !NUR_GERAET.includes(f)) felder[f] = z;
      db.set(k, neu); db.set('einstellungenFelder', felder);
    } else db.set(k, v);
  }
  if (typeof d.handyStand === 'number') {
    // vom PC Bestätigtes aufräumen
    db.set('regelnGeloescht', db.regelnGeloescht().filter((w) => w.zeit > bis));
    const gelernt = db.get<GelerntEreignis[]>('gelerntNeu', []);
    if (gelernt.some((x) => x.zeit <= bis)) db.set('gelerntNeu', gelernt.filter((x) => x.zeit > bis));
  }
  db.set('bestaetigtBis', bis);
  db.set('pcStand', d.zeit);
  db.set('pcMaxId', pcMaxId);
  return true;
}

/** Noch nicht beim PC angekommene Handy-Änderungen nach dem Übernehmen des PC-Stands wieder einspielen. */
function wiedereinspielen(db: Speicher, o: ReturnType<typeof offeneAenderungen>) {
  const pr = db.db.prepare('SELECT erledigt FROM pruefen WHERE mail_id = ?');
  for (const p of o.pruefen) {
    const da = pr.get(p.mail_id) as any;
    if (!da) einfuegen(db, 'pruefen', [p], 'INSERT OR IGNORE');
    else if (da.erledigt == null) db.db.prepare('UPDATE pruefen SET erledigt = ? WHERE mail_id = ?').run(p.erledigt, p.mail_id);
  }
  einfuegen(db, 'verarbeitet', o.verarbeitet, 'INSERT OR IGNORE');
  const regel = db.db.prepare('SELECT id FROM regeln WHERE art = ? AND feld = ? AND wert = ?');
  for (const r of o.regeln) {
    const da = regel.get(r.art, r.feld, r.wert) as any;
    if (!da) einfuegen(db, 'regeln', [r], 'INSERT OR IGNORE');
    else db.db.prepare('UPDATE regeln SET aktiv = ?, bestaetigt = MAX(bestaetigt, ?), kategorie = ? WHERE id = ?').run(r.aktiv, r.bestaetigt, r.kategorie ?? null, da.id);
  }
  const weg = db.db.prepare('DELETE FROM regeln WHERE art = ? AND feld = ? AND wert = ?');
  for (const w of o.regelWeg) weg.run(w.art, w.feld, w.wert);
  rueckgaengigSetzen(db, o.rueckgaengig);
}

function rueckgaengigSetzen(db: Speicher, marken: RueckgaengigMarke[]) {
  const mit = db.db.prepare('UPDATE protokoll SET rueckgaengig = ? WHERE mail_id = ? AND zeit = ? AND durchlauf = ? AND rueckgaengig IS NULL');
  const ohne = db.db.prepare('UPDATE protokoll SET rueckgaengig = ? WHERE mail_id = ? AND zeit = ? AND rueckgaengig IS NULL');
  for (const m of marken) {
    if (m.durchlauf != null) mit.run(m.rueckgaengig, m.mail_id, m.zeit, m.durchlauf);
    else ohne.run(m.rueckgaengig, m.mail_id, m.zeit);
  }
}

// ---------------- Handy → PC ----------------
/** Alles, was am Handy noch nicht beim PC ist. Der Entwurf wird jedes Mal ersetzt – darum immer ALLES Offene mitschicken. */
export function handyExport(db: Speicher, jetzt = Date.now()): HandyDaten | null {
  const seit = bestaetigtBis(db), maxPc = db.get<number>('pcMaxId', 0);
  const protokoll = alle(db, 'SELECT * FROM protokoll WHERE id > ?', maxPc).map(({ id: _id, ...rest }) => rest);
  const o = offeneAenderungen(db, seit);
  const regeln = alle(db, 'SELECT art, feld, wert, kategorie, aktiv, bestaetigt, erstellt FROM regeln');
  const gelernt = db.get<GelerntEreignis[]>('gelerntNeu', []);
  if (!protokoll.length && !o.pruefen.length && !o.verarbeitet.length && !gelernt.length && !o.regelStand.length && !o.regelWeg.length
    && !o.rueckgaengig.length && !Object.keys(o.einstellungen).length && regeln.length === db.get<number>('regelnBeiImport', -1)) return null;
  return { v: 1, zeit: jetzt, protokoll, regeln, pruefen: o.pruefen, verarbeitet: o.verarbeitet, gelernt,
    regelStand: o.regelStand, regelWeg: o.regelWeg, rueckgaengig: o.rueckgaengig, einstellungen: o.einstellungen };
}

/** Das Handy hat `d` erfolgreich in Gmail abgelegt (für ältere PCs ohne Bestätigung). */
export function handyHochgeladen(db: Speicher, d: HandyDaten) { db.set('hochgeladenBis', Math.max(d.zeit, db.get<number>('hochgeladenBis', 0))); }

/** PC fügt die Handy-Änderungen ein (doppelte Einträge werden erkannt). */
export function handyImport(db: Speicher, d: HandyDaten): number {
  if (d.zeit <= db.get<number>('handyStand', 0)) return 0;
  let neu = 0;
  const filterWeg: string[] = [];
  db.db.exec('BEGIN');
  try {
    const vorhanden = db.db.prepare('SELECT 1 FROM protokoll WHERE mail_id = ? AND zeit = ? AND durchlauf = ?');
    for (const z of d.protokoll) if (!vorhanden.get(z.mail_id, z.zeit, z.durchlauf)) { einfuegen(db, 'protokoll', [z], 'INSERT OR IGNORE'); neu++; }
    // Regeln: neue übernehmen, bei bekannten das stärkere Wissen behalten (Gmail-Filter-ID des PCs bleibt)
    const zeiten = db.regelZeiten();
    const amPcWeg = new Map(db.regelnGeloescht().map((w) => [schluessel(w), w.zeit]));
    const handyZeit = new Map((d.regelStand ?? []).map((s) => [schluessel(s), s.zeit]));
    const regel = db.db.prepare('SELECT id, bestaetigt, aktiv, erstellt, gmail_filter_id FROM regeln WHERE art = ? AND feld = ? AND wert = ?');
    for (const r of d.regeln) {
      const da = regel.get(r.art, r.feld, r.wert) as any;
      if (!da) {
        // am PC gelöscht und am Handy seitdem nicht neu gelernt → nicht wieder anlegen
        const pcWeg = amPcWeg.get(schluessel(r));
        if (pcWeg !== undefined && pcWeg >= (handyZeit.get(schluessel(r)) ?? Number(r.erstellt))) continue;
        einfuegen(db, 'regeln', [r], 'INSERT OR IGNORE');
      } else if (Number(r.bestaetigt) > Number(da.bestaetigt)) db.db.prepare('UPDATE regeln SET bestaetigt = ?, kategorie = ? WHERE id = ?').run(r.bestaetigt, r.kategorie ?? null, da.id);
    }
    // am Handy ein-/ausgeschaltet – gilt, wenn neuer als die letzte Änderung am PC
    for (const s of d.regelStand ?? []) {
      const da = regel.get(s.art, s.feld, s.wert) as any;
      if (!da || s.zeit <= (zeiten[schluessel(s)] ?? 0) || Number(da.aktiv) === Number(s.aktiv)) continue;
      if (!s.aktiv && da.gmail_filter_id) { filterWeg.push(da.gmail_filter_id); db.regelFilter(da.id, null); }
      db.regelSchalten(da.id, !!s.aktiv, s.zeit);
    }
    // am Handy gelöscht – außer die Regel wurde am PC danach geändert/neu gelernt
    for (const w of d.regelWeg ?? []) {
      const da = regel.get(w.art, w.feld, w.wert) as any;
      if (!da || w.zeit < (zeiten[schluessel(w)] ?? 0)) continue;
      if (da.gmail_filter_id) filterWeg.push(da.gmail_filter_id);
      db.regelLoeschen(da.id, w.zeit);
    }
    const erl = db.db.prepare('UPDATE pruefen SET erledigt = ? WHERE mail_id = ? AND erledigt IS NULL');
    for (const p of d.pruefen) erl.run(p.erledigt, p.mail_id);
    einfuegen(db, 'verarbeitet', d.verarbeitet, 'INSERT OR IGNORE');
    rueckgaengigSetzen(db, d.rueckgaengig ?? []);
    db.db.exec('COMMIT');
  } catch (e) { db.db.exec('ROLLBACK'); throw e; }
  // Gmail-Filter gelöschter/ausgeschalteter Regeln: der PC-Dienst löscht sie (Liste in kv „filterZuLoeschen“)
  if (filterWeg.length) db.set('filterZuLoeschen', [...new Set([...db.get<string[]>('filterZuLoeschen', []), ...filterWeg])]);
  // Einstellungen: am Handy neuer geändert → übernehmen (Probelauf & Co. bleiben Sache des jeweiligen Geräts)
  const pcFelder = db.get<Record<string, number>>('einstellungenFelder', {});
  for (const [f, { wert, zeit }] of Object.entries(d.einstellungen ?? {})) {
    if (NUR_GERAET.includes(f) || zeit <= (pcFelder[f] ?? 0)) continue;
    db.speichereEinstellungen({ [f]: wert } as any, zeit);
  }
  db.set('handyStand', d.zeit);
  // Am Handy Gelerntes ins Ordner-Gedächtnis des PCs (jedes Ereignis nur einmal)
  const bis = db.get<number>('handyGelerntBis', 0);
  const frisch = (d.gelernt ?? []).filter((x) => x.zeit > bis);
  if (frisch.length) {
    const g = db.get<Gedaechtnis>('ordnerGedaechtnis', leer());
    for (const x of frisch) beobachte(g, x.m, x.ordner, x.zeit, { aus: x.aus });
    db.set('ordnerGedaechtnis', g); db.set('handyGelerntBis', Math.max(...frisch.map((x) => x.zeit)));
  }
  return neu;
}

/**
 * Hochladen zum PC etwas später bündeln (mehrere Aktionen → ein Upload), aber jederzeit sofort ausführbar und abwartbar –
 * z. B. vor dem Seitenwechsel oder wenn die App in den Hintergrund geht (sonst ginge der wartende Upload verloren).
 */
export function spaeterHochladen(hochladen: () => Promise<void>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let laeuft: Promise<void> | null = null;
  const ausfuehren = (): Promise<void> => {
    if (timer) { clearTimeout(timer); timer = null; }
    // läuft schon einer: danach noch einmal (es könnte Neues dazugekommen sein)
    const vorher = laeuft ?? Promise.resolve();
    const p: Promise<void> = vorher.then(() => hochladen()).catch(() => {}).finally(() => { if (laeuft === p) laeuft = null; });
    laeuft = p;
    return p;
  };
  return {
    planen() { if (timer) clearTimeout(timer); timer = setTimeout(() => void ausfuehren(), ms); },
    /** Wartet ein Upload? Dann jetzt sofort ausführen und abwarten. Läuft gerade einer, auf ihn warten. */
    async jetzt() { if (timer) await ausfuehren(); else if (laeuft) await laeuft; },
    get wartet() { return !!timer; },
  };
}

// ---------------- Transport: Entwurf mit Datei-Anhang ----------------
export function datenNachricht(betreff: string, an: string, json: string): string {
  const grenze = `tmd${Date.now().toString(36)}`;
  const b64 = (s: string) => bytesZuBase64(new TextEncoder().encode(s)).replace(/.{76}/g, '$&\r\n');
  return [`To: ${an}`, `Subject: =?UTF-8?B?${b64(betreff).replace(/\r\n/g, '')}?=`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${grenze}"`, '',
    `--${grenze}`, 'Content-Type: text/plain; charset=UTF-8', '', "Diesen Entwurf hält Tiry's Mails von selbst aktuell (Abgleich PC ⇄ Handy). Bitte nicht löschen und nicht absenden.", '',
    `--${grenze}`, 'Content-Type: application/json; name="daten.json"', 'Content-Disposition: attachment; filename="daten.json"', 'Content-Transfer-Encoding: base64', '', b64(json),
    `--${grenze}--`].join('\r\n');
}
