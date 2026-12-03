// Electron-Hauptprozess: Fenster, Tray, Autostart, IPC, Hintergrunddienst.
import { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, dialog, powerMonitor, protocol, shell, session, screen, net } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { Speicher } from '../core/db';
import { Aufraeumer } from '../core/service';
import { erzeugeGoogleGmail, type GmailPort } from '../core/gmail';
import { erzeugeClaudeKi, kiBudget } from '../core/ai';
import { ordneEin } from '../core/pipeline';
import { KATEGORIE_NAME } from '../core/types';
import { Anmeldung } from './auth';
import { erzeugeDemo } from './demo';
import { Postfach } from '../core/postfach';
import { textZuHtml } from '../core/mime';
import { grosseDateiHochladen, DRIVE_SCOPE } from './drive';
import { vorlageHtml } from '../core/vorlage';
import { starteUpdater } from './update';
import { Oberflaeche, type OberflaecheStand } from './oberflaeche';
import { dunkelCss, dunkelMarkieren, schonDunkel } from '../core/dunkel';
/** Live-Vorschau der gestalteten Mail beim Schreiben. */
let vorschauHtml = '';

/** Bis zu dieser Summe gehen Dateien als normaler Anhang mit (Gmail-Grenze 25 MB, Base64 macht ~33 % größer). */
const ANHANG_GRENZE = 18 * 1024 * 1024;
/** Nur Dateien, die Tiry selbst im Datei-Dialog gewählt hat, dürfen verschickt werden. */
const erlaubtePfade = new Set<string>();

const NAME = "Tiry's Mails";
// Eigenes Protokoll für die abgeschottete Anzeige von Mail-Inhalten (eigene CSP je Antwort)
protocol.registerSchemesAsPrivileged([{ scheme: 'tmail', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true /* PDF-Vorschau */ } }]);

const DEMO = process.argv.includes('--demo');
// Nach einem stillen Update (PC war unbenutzt) wieder unsichtbar im Tray starten
const STILL_MARKE = path.join(app.getPath('appData'), 'Email-Aufräumer', 'nach-update-still');
const VERSTECKT = process.argv.includes('--hidden') || (() => { try { fs.unlinkSync(STILL_MARKE); return true; } catch { return false; } })();
const LESETEST = process.argv.includes('--lesetest');
const SMOKE = process.env.AUFRAEUMER_SMOKE === '1';

// Daten bleiben im bisherigen Ordner (Anmeldung, Verlauf, Regeln) – auch nach der Umbenennung in „Tiry's Mails“
if (process.env.AUFRAEUMER_DATA) app.setPath('userData', process.env.AUFRAEUMER_DATA);
else app.setPath('userData', path.join(app.getPath('appData'), 'Email-Aufräumer'));
const ORDNER = DEMO ? path.join(app.getPath('temp'), `email-aufraeumer-demo-${process.pid}`) : app.getPath('userData');

if (!SMOKE && !app.requestSingleInstanceLock()) app.quit();

let fenster: BrowserWindow | null = null;
let tray: Tray | null = null;
let beenden = false;
let dienst: Aufraeumer | null = null;
let updater: ReturnType<typeof starteUpdater> | null = null;
let letzteGelesen: string[] = [];
let postfach: Postfach | null = null;
/** Zuletzt geöffnete Mails für die Anzeige über tmail:// (id → HTML + Anhänge). */
const anzeige = new Map<string, { html: string; cids: Record<string, string> }>();
let db: Speicher;
const anmeldung = new Anmeldung(ORDNER);
const logZeilen: string[] = [];

function sende(kanal: string, daten: unknown) {
  if (fenster && !fenster.isDestroyed()) fenster.webContents.send('ereignis', kanal, daten);
}

function log(s: string) {
  logZeilen.push(s); if (logZeilen.length > 500) logZeilen.shift();
  try { fs.appendFileSync(path.join(ORDNER, 'aufraeumer.log'), s + '\n'); } catch { /* egal */ }
  sende('log', s);
}

function icon(name: string) {
  const p = path.join(__dirname, '..', '..', 'assets', name);
  return fs.existsSync(p) ? nativeImage.createFromPath(p) : nativeImage.createEmpty();
}

function gmailErzeugen(): GmailPort | null {
  if (DEMO) return null;
  if (!anmeldung.istAngemeldet()) return null;
  return erzeugeGoogleGmail(anmeldung.client_(), (m, e) => db.quoteZaehlen(m, e), log);
}

async function dienstStarten(gmail: GmailPort) {
  dienst?.stoppen();
  dienst = new Aufraeumer({ gmail, db, ki: erzeugeClaudeKi() });
  const d = dienst;
  postfach = new Postfach(gmail.vorrang ?? gmail, (id) => (db.db.prepare('SELECT kategorie FROM protokoll WHERE mail_id = ? ORDER BY id DESC LIMIT 1').get(id) as any)?.kategorie ?? null, () => d.email || 'ich');
  postfach.platz = (b) => db.platzMerken(b);
  postfach.nachAktion = (vorher, a) => void d.lerneAusAktion(vorher, a).catch(() => {});
  // Sicherung: viele Meldungen in kurzer Zeit (z. B. Nachsortieren nach dem Start) → eine Sammelmeldung statt Flut
  let fenster0 = 0, anzahl = 0, sammel: ReturnType<typeof setTimeout> | null = null;
  const aktionWeiter = (d: unknown) => {
    const jetzt = Date.now();
    if (jetzt - fenster0 > 1000) { fenster0 = jetzt; anzahl = 0; }
    if (++anzahl <= 8) { sende('aktion', d); return; }
    if (!sammel) sammel = setTimeout(() => { sammel = null; sende('postfach', { neu: 0 }); sende('status', dienst?.statusInfo()); }, 1200);
  };
  for (const k of ['aktion', 'status', 'altbestand', 'frage', 'postfach', 'entruempeln', 'einordnen']) dienst.on(k, (d) => { if (k === 'aktion') aktionWeiter(d); else sende(k, d); if (k === 'status') aktualisiereTray(); });
  dienst.on('log', log);
  await dienst.starten();
}

function aktualisiereTray() {
  if (!tray) return;
  const s = dienst?.statusInfo();
  const text = !s ? 'Nicht angemeldet' : s.status === 'fehler' ? `Fehler: ${s.fehler}` : s.trockenlauf ? 'Trockenlauf' : 'Läuft';
  tray.setToolTip(`${NAME} – ${text}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `${NAME} – ${text}`, enabled: false },
    { type: 'separator' },
    { label: 'Öffnen', click: zeigeFenster },
    { label: 'Jetzt prüfen', enabled: !!dienst, click: () => void dienst?.tick() },
    { type: 'separator' },
    { label: 'Beenden', click: () => { beenden = true; app.quit(); } },
  ]));
}

function zeigeFenster() {
  if (!fenster) erzeugeFenster();
  if (!SMOKE) vollbild();
  fenster!.show(); fenster!.focus();
}

/** Immer im Vollbild (maximiert) starten – auch nach Neustart/Update. Klappt Maximieren nicht, volle Arbeitsfläche setzen. */
function vollbild() {
  if (!fenster || fenster.isMaximized()) return;
  fenster.maximize();
  if (!fenster.isMaximized()) fenster.setBounds(screen.getDisplayMatching(fenster.getBounds()).workArea);
}

// Oberfläche wie bei SparRadar: neueste geprüfte Fassung aus dem Netz, sonst die eingebaute
let oberflaeche: Oberflaeche | null = null;
let obStand: OberflaecheStand = { quelle: 'eingebaut', stand: 0, kennung: '' };
function ob(): Oberflaeche {
  if (!oberflaeche) oberflaeche = new Oberflaeche(app.getPath('userData'), path.join(__dirname, '..', 'renderer'), new Set(Object.keys(API)), log, async (url) => {
    const r = await net.fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  return oberflaeche;
}
function oberflaecheDatei(): string {
  if (DEMO || SMOKE) { obStand = { quelle: 'eingebaut', stand: 0, kennung: 'demo' }; return path.join(__dirname, '..', 'renderer', 'index.html'); }
  const w = ob().waehle(); obStand = w.stand; return w.datei;
}

function erzeugeFenster() {
  fenster = new BrowserWindow({
    width: 1440, height: 920, minWidth: 380, minHeight: 600, show: false, backgroundColor: '#14161a',
    title: NAME, icon: icon('icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: true, plugins: true /* PDF-Vorschau für Anhänge */ },
  });
  fenster.setMenu(null);
  fenster.loadFile(oberflaecheDatei());
  fenster.once('ready-to-show', () => { if (!VERSTECKT) { if (!SMOKE) vollbild(); fenster!.show(); } });
  // Schließen = in den Tray, Programm arbeitet weiter
  fenster.on('close', (e) => { if (!beenden && !SMOKE) { e.preventDefault(); fenster!.hide(); } });
  for (const ev of ['minimize', 'hide', 'restore', 'show'] as const) {
    fenster.on(ev as any, () => sende('sichtbar', !(fenster!.isMinimized() || !fenster!.isVisible())));
  }
  // Links aus Mails: nie im Programm öffnen. http(s) → normaler Browser, mailto → eigenes Schreibfenster.
  fenster.webContents.setWindowOpenHandler(({ url }) => { linkOeffnen(url); return { action: 'deny' }; });
  fenster.webContents.on('will-navigate', (e) => e.preventDefault());
  fenster.webContents.on('will-frame-navigate', (e: any) => {
    if (e.isMainFrame) return;
    if (String(e.url).startsWith('tmail:')) return;
    // eingebauter PDF-Betrachter von Chromium (Anhang-Vorschau) – nur genau diese Erweiterung
    if (String(e.url).startsWith('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/')) return;
    e.preventDefault(); linkOeffnen(e.url);
  });
}

// ---------------- IPC ----------------
type Fn = (...a: any[]) => unknown;
function linkOeffnen(url: string) {
  if (/^mailto:/i.test(url)) { sende('mailto', url); return; }
  if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
}

/** Baut das sichere Anzeige-Dokument einer Mail. */
/** Die bewegten Bilder der Mail-Vorlage (werden eingebettet, damit jeder Empfänger das Design sofort sieht). */
let bilderCache: { kopf: Uint8Array; logo: Uint8Array } | null = null;
/** Auf dem Gerät erzeugte Bilder (data:-URLs vom Schreibfenster) → Bytes; sonst die festen Bilder. */
function mailBilderAus(p?: { kopf?: string; signatur?: string; anruf?: string; whatsapp?: string; karte?: string }) {
  const bytes = (u?: string) => (u && u.startsWith('data:') ? new Uint8Array(Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')) : undefined);
  const kopf = bytes(p?.kopf), logo = bytes(p?.signatur);
  if (kopf && logo) return { kopf, logo, anruf: bytes(p?.anruf), whatsapp: bytes(p?.whatsapp), karte: bytes(p?.karte), persoenlich: true };
  return mailBilder();
}
function mailBilder() {
  if (!bilderCache) { const d = path.join(__dirname, '..', 'renderer', 'post'); bilderCache = { kopf: new Uint8Array(fs.readFileSync(path.join(d, 'nachtsee.jpg'))), logo: new Uint8Array(fs.readFileSync(path.join(d, 'kontakt.jpg'))) }; }
  return bilderCache;
}

function mailDokument(id: string, bilder: boolean, sperre: boolean): string {
  const a = anzeige.get(id);
  let html = a?.html ?? '<p>Mail nicht geladen.</p>';
  // eingebettete Bilder (cid:) aus den Anhängen
  html = html.replace(/(["'(])cid:([^"')\s>]+)/gi, (m, q, cid) => (a?.cids[cid] ? `${q}${a.cids[cid]}` : m));
  if (sperre) html = html.replace(/\shref\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' data-gesperrt="1"');
  const csp = `default-src 'none'; style-src 'unsafe-inline' data:; font-src data:; img-src data: tmail:${bilder ? ' https: http:' : ''}; media-src 'none'; frame-src 'none'; form-action 'none'`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank">
<style>html{background:#fff;color:#16181c}body{margin:22px 26px;font:15px/1.55 system-ui,'Segoe UI',sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}a{color:#0b57d0}[data-gesperrt]{color:#888;text-decoration:line-through;pointer-events:none}${schonDunkel(html) ? "html,body{background:#07090c!important;margin:0!important;padding:0!important}" : dunkelCss()}</style></head><body>${dunkelMarkieren(html)}</body></html>`;
}

const API: Record<string, Fn> = {
  // vorschau: dieses Programm kann Anhänge (PDF, Bilder, Text) direkt anzeigen – ältere nicht
  updateStand: () => ({ ...(updater?.stand() ?? { stand: 'aus', version: app.getVersion() }), vorschau: true }),
  oberflaecheStand: () => obStand,
  googleBremse: () => dienst?.googleBremse() ?? 0,
  updateJetzt: () => updater?.jetzt(),
  updateSuchen: () => updater?.suchen(),
  async zustand() {
    return {
      demo: DEMO, credentials: DEMO || anmeldung.hatCredentials(), angemeldet: DEMO || anmeldung.istAngemeldet(),
      status: dienst?.statusInfo() ?? null, statistik: db.statistik(), einstellungen: db.einstellungen(),
      altbestand: dienst?.zurAnzeige('altbestand') ?? null, einordnen: dienst?.zurAnzeige('einordnen') ?? null, einordnenRueck: !!db.get('einordnenLetzter', null), entruempeln: dienst?.zurAnzeige('entruempeln') ?? null, entruempelnRueck: !!db.get('entruempelnLetzter', null), autoFilter: dienst?.autoFilterAnzahl() ?? 0, kontakte: db.anzahlKontakte(),
      ki: { schluessel: !!process.env.ANTHROPIC_API_KEY, ausgegebenEuro: kiBudget(() => db.get('kiVerbrauch', { ausgegebenUsd: 0, monat: '' }), () => {}, () => 0, () => db.einstellungen().kiUsdProEuro).ausgegebenEuro() },
      autostart: app.getLoginItemSettings().openAtLogin, kategorien: KATEGORIE_NAME, drive: DEMO || anmeldung.hatScope(DRIVE_SCOPE),
    };
  },
  protokoll: (f) => db.protokoll(f ?? {}),
  zuPruefen: () => db.zuPruefen(),
  entscheide: (id, wahl) => dienst!.entscheide(id, wahl),
  alleWieVorgeschlagen: () => dienst!.alleWieVorgeschlagen(),
  absender: () => db.topAbsender(60),
  absenderAktion: (a, akt) => dienst!.absenderAktion(a, akt),
  regeln: () => ({ regeln: db.regeln(), kandidaten: dienst?.filterKandidaten().map((r) => r.id) ?? [] }),
  regelSchalten: (id, an) => dienst!.regelSchalten(id, an),
  regelLoeschen: (id) => dienst!.regelLoeschen(id),
  gedaechtnis: () => dienst?.gedaechtnisUebersicht() ?? [],
  gedaechtnisVergessen: (wer, art) => dienst!.gedaechtnisVergessen(wer, art),
  regelAnlegen: async (art, feld, wert, kat) => { db.regelMerken(art, feld, wert, kat ?? null); await dienst?.filterExport(); },
  speichereEinstellungen: (teil) => {
    const neu = db.speichereEinstellungen(teil);
    if ('autostart' in teil && !DEMO && app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!teil.autostart, args: ['--hidden'] });
    if ('intervallSek' in teil) dienst?.neuPlanen();
    return neu;
  },
  scharfSchalten: () => dienst!.scharfSchalten(),
  trockenlaufWieder: () => dienst!.trockenlaufWieder(),
  einordnenVorschau: () => dienst!.einordnenVorschau(),
  einordnenStarten: () => dienst!.einordnenStarten(), // nur einmalig – danach verschiebt Tiry selbst
  allesEinordnen: () => dienst!.allesEinordnen(),
  async pfAlleGelesen(id) { const ids = await postfach!.alleGelesen(id); letzteGelesen = ids; return ids.length; },
  async pfAlleGelesenZurueck() { const ids = letzteGelesen; letzteGelesen = []; await postfach!.wiederUngelesen(ids); return ids.length; },
  einordnenRueckgaengig: () => dienst!.einordnenRueckgaengig(),
  entruempelnVorschau: () => dienst!.entruempelnVorschau(),
  entruempelnStarten: () => dienst!.entruempelnStarten(),
  entruempelnRueckgaengig: () => dienst!.entruempelnRueckgaengig(),
  autoFilterAus: async () => dienst?.autoFilterEntfernen() ?? 0,
  filterFreigeben: async () => { db.speichereEinstellungen({ filterExportFreigegeben: true }); return dienst!.filterExport(); },
  rueckgaengig: (id) => dienst!.rueckgaengig(id),
  durchlaufRueckgaengig: (lauf) => dienst!.durchlaufRueckgaengig(lauf),
  altbestandVorschau: () => dienst!.altbestandVorschau(),
  altbestandStarten: () => dienst!.altbestandStarten(),
  jetztPruefen: () => dienst!.tick(),
  log: () => logZeilen.slice(-200),
  async credentialsWaehlen() {
    const r = await dialog.showOpenDialog(fenster!, { title: 'credentials.json auswählen', filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return false;
    anmeldung.credentialsUebernehmen(r.filePaths[0]);
    return true;
  },
  // ---------------- Tiry's Mails: Postfach ----------------
  pfOrdner: () => postfach!.ordner(),
  pfListe: (ordner, suche, token) => postfach!.liste(ordner, suche ?? '', token ?? undefined),
  async pfLesen(id) {
    const m = await postfach!.lesen(id);
    const cids: Record<string, string> = {};
    for (const an of m.anhaenge) if (an.cid && an.anhangId) cids[an.cid] = `tmail://anhang/${encodeURIComponent(id)}/${encodeURIComponent(an.anhangId)}?mime=${encodeURIComponent(an.mime)}`;
    anzeige.set(id, { html: m.html ?? textZuHtml(m.text ?? ''), cids });
    if (anzeige.size > 30) anzeige.delete(anzeige.keys().next().value!);
    const fern = /<img[^>]+src\s*=\s*["']?https?:/i.test(m.html ?? '') || /url\(\s*["']?https?:/i.test(m.html ?? '');
    return { ...m, html: undefined, text: undefined, fernBilder: fern, bilderAuto: db.einstellungen().bilderAuto !== false, anzeigeUrl: `tmail://mail/${encodeURIComponent(id)}` };
  },
  pfVorlage: (id, art) => postfach!.vorlage(id, art),
  pfEntwurf: (e) => postfach!.entwurfSpeichern(e),
  pfEntwurfLoeschen: (id) => postfach!.entwurfLoeschen(id),
  pfEntwurfOeffnen: (id) => postfach!.entwurfOeffnen(id),
  async pfSenden(e) {
    const dateien: Array<{ name: string; mime: string; groesse: number; pfad: string }> = (e.anhaenge ?? []).filter((a: any) => erlaubtePfade.has(a.pfad));
    // kleinste zuerst als Anhang, bis die Grenze erreicht ist; der Rest über Google Drive
    const sortiert = [...dateien].sort((a, b) => a.groesse - b.groesse);
    const anhang: typeof dateien = [], gross: typeof dateien = [];
    let summe = 0;
    for (const d of sortiert) { if (summe + d.groesse <= ANHANG_GRENZE) { anhang.push(d); summe += d.groesse; } else gross.push(d); }
    const links: Array<{ name: string; groesse: number; link: string }> = [];
    if (gross.length) {
      if (DEMO) gross.forEach((d) => links.push({ name: d.name, groesse: d.groesse, link: `https://drive.google.com/file/d/demo-${encodeURIComponent(d.name)}/view` }));
      else {
        if (!anmeldung.hatScope(DRIVE_SCOPE)) throw new Error('Große Dateien gehen über Google Drive. Dafür einmal neu anmelden: Einstellungen → Konto → „Neu anmelden“ (und in Google Cloud die Drive-API einschalten, siehe Anleitung).');
        for (const d of gross) {
          const r = await grosseDateiHochladen(anmeldung.client_(), d, (p) => sende('senden', `„${d.name}“ wird hochgeladen … ${p} %`));
          links.push({ name: d.name, groesse: d.groesse, link: r.link });
        }
      }
    }
    const mb = (n: number) => `${(n / 1_048_576).toFixed(1).replace('.', ',')} MB`;
    const text = links.length ? `${e.text}\n\n— Große Dateien zum Herunterladen —\n${links.map((l) => `${l.name} (${mb(l.groesse)}): ${l.link}`).join('\n')}` : e.text;
    sende('senden', 'Wird gesendet …');
    await postfach!.senden({ ...e, persoenlich: undefined, signatur: db.einstellungen().signatur, bilder: mailBilderAus(e.persoenlich), text, links, anhaenge: anhang.map((d) => ({ name: d.name, mime: d.mime, daten: new Uint8Array(fs.readFileSync(d.pfad)) })) });
    for (const d of dateien) erlaubtePfade.delete(d.pfad);
    if (e.entwurfId) void postfach!.entwurfLoeschen(e.entwurfId).catch(() => {}); // gesendet → Entwurf weg
    return { anhaenge: anhang.length, links: links.length };
  },
  /** Testmail: genau diese Mail an Tiry selbst – damit er sieht, wie sie beim Empfänger ankommt. */
  async pfTestMail(e) {
    const ich = DEMO ? 'tiry@example.de' : dienst?.email;
    if (!ich) throw new Error('Deine Adresse ist noch nicht bekannt – kurz warten, bis das Postfach geladen ist.');
    const dateien: Array<{ name: string; mime: string; groesse: number; pfad: string }> = (e.anhaenge ?? []).filter((a: any) => erlaubtePfade.has(a.pfad) && a.groesse <= ANHANG_GRENZE);
    await postfach!.senden({ signatur: db.einstellungen().signatur, bilder: mailBilderAus(e.persoenlich), an: [ich], betreff: `Test: ${e.betreff || 'Neue Nachricht'}`, text: e.text || 'Das ist eine Testmail aus Tiry\'s Mails.', gestaltet: e.gestaltet !== false,
      anhaenge: dateien.map((d) => ({ name: d.name, mime: d.mime, daten: new Uint8Array(fs.readFileSync(d.pfad)) })) });
    return ich;
  },
  pfAktion: (ids, a) => postfach!.aktion(ids, a),
  pfSpamLeeren: () => postfach!.spamLeeren(),
  pfPapierkorbLeeren: () => postfach!.papierkorbLeeren(),
  pfVorladen: (ids) => postfach!.vorladen(ids as string[]),
  pfRueckgaengig: () => postfach!.rueckgaengig(),
  pfOrdnerAnlegen: (name) => postfach!.ordnerAnlegen(name),
  pfOrdnerInhalt: (id) => postfach!.ordnerInhalt(id as string),
  async pfOrdnerLoeschen(id) {
    const r = await postfach!.ordnerLoeschen(id as string, (erledigt, gesamt) => sende('ordnerLoeschen', { erledigt, gesamt }));
    db.set('ordnerGeloescht', { name: r.name, ids: r.papierkorb, zeit: Date.now(), bytes: r.bytes ?? 0 }); db.set('ordnerGeloeschtListe', null);
    dienst?.ordnerVergessen(r.name);
    return { name: r.name, papierkorb: r.papierkorb.length, stern: r.stern, bytes: r.bytes ?? 0 };
  },
  async pfOrdnerZurueck() {
    // einzelner Ordner oder mehrere auf einmal
    const liste = db.get<Array<{ name: string; ids: string[]; bytes?: number }> | null>('ordnerGeloeschtListe', null);
    const g = db.get<{ name: string; ids: string[]; bytes?: number } | null>('ordnerGeloescht', null);
    const alle = liste ?? (g ? [g] : []);
    let n = 0;
    for (const x of alle) { n += await postfach!.ordnerWiederherstellen(x.name, x.ids); db.platzMerken(-(x.bytes ?? 0)); }
    db.set('ordnerGeloescht', null); db.set('ordnerGeloeschtListe', null);
    return n;
  },
  /** Mehrere Ordner samt Mails auf einmal löschen (Fortschritt über alle Ordner zusammen). */
  async pfOrdnerMehrLoeschen(ids) {
    const liste = ids as string[];
    const geloescht: Array<{ name: string; ids: string[]; bytes: number }> = [];
    let fertig = 0, papierkorb = 0, bytes = 0, fehler = 0; let grund = '';
    for (const id of liste) {
      let r: Awaited<ReturnType<Postfach['ordnerLoeschen']>>;
      try { r = await postfach!.ordnerLoeschen(id, (erledigt, gesamt) => sende('ordnerLoeschen', { erledigt, gesamt, ordner: fertig + 1, ordnerGesamt: liste.length, name: '' })); }
      catch (e) { grund = (e as Error).message; log(`Ordner ${id} übersprungen: ${grund}`); fehler++; continue; } // ein Ordner darf den Rest nicht stoppen – zählt aber NICHT als gelöscht
      geloescht.push({ name: r.name, ids: r.papierkorb, bytes: r.bytes ?? 0 });
      dienst?.ordnerVergessen(r.name);
      papierkorb += r.papierkorb.length; bytes += r.bytes ?? 0; fertig++;
      db.set('ordnerGeloeschtListe', geloescht); db.set('ordnerGeloescht', null);
    }
    return { ordner: fertig, papierkorb, bytes, fehler, grund };
  },
  async pfAnhangSpeichern(mailId, anhang) {
    const r = await dialog.showSaveDialog(fenster!, { defaultPath: path.join(app.getPath('downloads'), anhang.name) });
    if (r.canceled || !r.filePath) return false;
    fs.writeFileSync(r.filePath, await postfach!.anhang(mailId, anhang));
    shell.showItemInFolder(r.filePath);
    return true;
  },
  async pfAnhangWaehlen() {
    const r = await dialog.showOpenDialog(fenster!, { title: 'Anhänge auswählen', properties: ['openFile', 'multiSelections'] });
    if (r.canceled) return [];
    return r.filePaths.map((p) => {
      erlaubtePfade.add(p);
      return { name: path.basename(p), mime: mimeVon(p), groesse: fs.statSync(p).size, pfad: p };
    });
  },
  ordnerListe: () => dienst?.ordnerListe() ?? [],
  ordnerSchalten: (basis, an) => dienst?.ordnerSchalten(basis, an),
  driveBereit: () => DEMO || anmeldung.hatScope(DRIVE_SCOPE),
  /** Live-Prüfung für den Drive-Assistenten: Berechtigung da? Drive-API im Google-Projekt an? */
  async driveTest() {
    if (DEMO) return { ok: true };
    if (!anmeldung.hatScope(DRIVE_SCOPE)) return { ok: false, schritt: 2, grund: 'Die Anmeldung hat noch keine Drive-Berechtigung.' };
    try {
      const { google } = require('googleapis') as typeof import('googleapis');
      await google.drive({ version: 'v3', auth: anmeldung.client_() }).files.list({ pageSize: 1, fields: 'files(id)' });
      return { ok: true };
    } catch (e: any) {
      const t = String(e?.message ?? e);
      if (/has not been used|is disabled|accessNotConfigured|SERVICE_DISABLED/i.test(t)) return { ok: false, schritt: 1, grund: 'Die Drive-API ist im Google-Projekt noch nicht eingeschaltet.' };
      return { ok: false, schritt: 0, grund: t };
    }
  },
  pfVorschau(e) {
    vorschauHtml = vorlageHtml({ betreff: e.betreff ?? '', text: e.text ?? '', vonName: e.vonName ?? 'Tiry', signatur: db.einstellungen().signatur,
      anhaenge: (e.anhaenge ?? []).map((a: any) => ({ name: a.name, groesse: a.groesse })),
      links: (e.anhaenge ?? []).filter((a: any) => a.gross).map((a: any) => ({ name: a.name, groesse: a.groesse, link: '#' })) });
    return `tmail://vorschau/${Date.now()}`;
  },
  async anmelden() {
    await anmeldung.anmelden();
    const g = gmailErzeugen();
    if (g) await dienstStarten(g);
    return true;
  },
};

ipcMain.handle('rufe', async (_e, name: string, ...args: unknown[]) => {
  const f = API[name];
  if (!f) throw new Error(`Unbekannter Aufruf ${name}`);
  return f(...args);
});

/** Phase 1: die letzten 50 Mails nur lesen und einordnen – nichts wird verändert. */
async function lesetest(gmail: GmailPort) {
  const { ids } = await gmail.liste('in:inbox', undefined, 50);
  const mails = await gmail.holeMetadaten(ids);
  const e = db.einstellungen();
  console.log(`\nLesetest – ${mails.length} Mails (nur lesen):`);
  for (const m of mails) {
    const r = await ordneEin(m, { einstellungen: { ...e, kiAn: false }, regeln: db.regeln(), istKontakt: (a) => db.istKontakt(a), historie: () => null });
    console.log(`${KATEGORIE_NAME[r.entscheidung.kategorie].padEnd(16)} ${String(r.entscheidung.sicherheit).padStart(3)} %  ${r.signale.absender.padEnd(40)} ${r.signale.betreff.slice(0, 60)}`);
  }
  console.log(`Quote: ${JSON.stringify(db.quoteHeute())}`);
}

app.whenReady().then(async () => {
  // Rechtschreibprüfung auf Deutsch
  try { session.defaultSession.setSpellCheckerLanguages(['de-DE']); } catch { /* Linux ohne Wörterbuch */ }
  fs.mkdirSync(ORDNER, { recursive: true });
  db = new Speicher(path.join(ORDNER, 'aufraeumer.db'));
  if (process.platform === 'win32') app.setAppUserModelId('de.tiry.email-aufraeumer');

  // Autostart beim ersten Start einschalten (Einstellung kann es abschalten)
  if (!DEMO && app.isPackaged && db.einstellungen().autostart && !app.getLoginItemSettings().openAtLogin) {
    app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] });
  }

  if (LESETEST) {
    const g = gmailErzeugen();
    if (!g) { console.error('Nicht angemeldet. Erst das Programm normal starten und anmelden.'); app.exit(1); return; }
    try { await lesetest(g); app.exit(0); } catch (err) { console.error(err); app.exit(1); }
    return;
  }

  tray = new Tray(icon('tray.png'));
  tray.on('click', zeigeFenster);
  aktualisiereTray();
  erzeugeFenster();
  // nicht neu starten/neu laden, während aufgeräumt wird oder Tiry gerade eine Mail schreibt / ein Dialog offen ist
  const beschaeftigt = async () => {
    const d = dienst as any;
    if (['vorschau', 'laeuft'].includes(d?.altbestand?.phase ?? '') || d?.entruempeln?.phase === 'laeuft' || d?.einordnen?.phase === 'laeuft') return true;
    if (!fenster || fenster.isDestroyed() || !fenster.isVisible()) return false;
    return !!(await fenster.webContents.executeJavaScript("!!document.querySelector('.tm-schreiben') || !!document.querySelector('dialog[open]')", true));
  };
  // Oberfläche aus dem Netz: 15 s nach dem Start, dann alle 5 Minuten und beim Öffnen des Fensters; neu laden, sobald Tiry nichts offen hat
  let obBereit = false, obSuche = 0;
  const obSuchen = async () => {
    if (DEMO || SMOKE || Date.now() - obSuche < 60_000) return; obSuche = Date.now();
    try { if (await ob().suchen(obStand)) obBereit = true; } catch (e) { log(`Oberfläche: ${(e as Error).message}`); }
  };
  const obEinspielen = async () => {
    if (!obBereit || !fenster || fenster.isDestroyed()) return;
    try { if (await beschaeftigt()) return; } catch { return; }
    obBereit = false; fenster.loadFile(oberflaecheDatei()); log(`Neue Oberfläche angezeigt (${obStand.kennung}).`);
  };
  if (!DEMO && !SMOKE) {
    setTimeout(() => void obSuchen().then(obEinspielen), 15_000);
    setInterval(() => void obSuchen().then(obEinspielen), 5 * 60_000).unref();
    setInterval(() => void obEinspielen(), 10_000).unref();
    fenster?.on('show', () => void obSuchen().then(obEinspielen)); fenster?.on('focus', () => void obSuchen().then(obEinspielen));
  }
  if (!DEMO && !SMOKE) updater = starteUpdater({
    melde: (s) => sende('update', s), log,
    fensterSichtbar: () => !!fenster && !fenster.isDestroyed() && fenster.isVisible(),
    beschaeftigt,
    vorBeenden: (still) => { beenden = true; dienst?.stoppen(); if (still) try { fs.writeFileSync(STILL_MARKE, '1'); } catch { /* egal */ } },
  });
  // Hänger-Erkennung: steht das Hauptprogramm > 1 s oder reagiert das Fenster nicht, ins Protokoll schreiben
  let takt = Date.now();
  setInterval(() => { const jetzt = Date.now(), stand = jetzt - takt - 500; takt = jetzt; if (stand > 1000) log(`Hänger: Hauptprogramm stand ${(stand / 1000).toFixed(1)} s`); }, 500).unref();
  fenster?.on('unresponsive', () => log('Hänger: Fenster reagiert nicht'));
  fenster?.on('responsive', () => log('Fenster reagiert wieder'));
  // Live-Abgleich: alle 2 s nachsehen, ob das Handy gerade etwas erledigt (nur wenn das Fenster offen ist)
  if (!SMOKE) setInterval(() => { if (dienst && fenster && !fenster.isDestroyed() && fenster.isVisible()) void dienst.fernLesen().catch(() => {}); }, 2000);
  // Sobald Tiry das Fenster öffnet oder anklickt: gleich nach einer neuen Version schauen (höchstens jede Minute)
  let letzteSuche = 0;
  const suchenBeiBlick = () => { if (Date.now() - letzteSuche > 60_000) { letzteSuche = Date.now(); void updater?.suchen(); } };
  fenster?.on('focus', suchenBeiBlick); fenster?.on('show', suchenBeiBlick);

  if (DEMO) {
    const demo = erzeugeDemo();
    demoInhalte(demo.gmail);
    db.regelMerken('schwarz', 'adresse', 'win@bitprofit.top', 'spam');
    db.regelMerken('weiss', 'domain', 'veloport.de', null);
    db.regelMerken('gelernt', 'adresse', 'werbung@weko.de', 'werbung'); db.regelMerken('gelernt', 'adresse', 'werbung@weko.de', 'werbung');
    await dienstStarten(demo.gmail);
    for (let i = 0; i < 24; i++) demo.tropfen();
    await dienst!.tick();
    // Weitere Mails tröpfeln alle paar Sekunden herein, der Dienst holt sie wie im echten Betrieb ab
    setInterval(() => { demo.tropfen(); void dienst!.tick(); }, SMOKE ? 1500 : 6000).unref();
  } else {
    const g = gmailErzeugen();
    if (g) void dienstStarten(g);
  }

  // Nach Standby sofort nachholen
  powerMonitor.on('resume', () => void dienst?.tick());
});

app.on('window-all-closed', () => { /* im Tray weiterlaufen */ });
app.on('second-instance', zeigeFenster);
app.on('before-quit', () => { beenden = true; dienst?.stoppen(); });

function mimeVon(p: string): string {
  const e = path.extname(p).toLowerCase();
  return ({ '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.txt': 'text/plain',
    '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.zip': 'application/zip', '.mp4': 'video/mp4' } as Record<string, string>)[e] ?? 'application/octet-stream';
}

/** Demo: ein paar Mails mit echtem Inhalt, damit die Leseansicht etwas zeigt. */
function demoInhalte(g: any) {
  for (const [id, m] of g.mails as Map<string, any>) {
    const betreff = m.headers.subject ?? '';
    if (/Bestellung|Paket|Rechnung|Black Week|Sonntag/i.test(betreff)) {
      g.inhalte.set(id, { html: `<table width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#f3efe6;padding:24px"><h1 style="font:700 24px system-ui;margin:0 0 8px">${betreff}</h1>
        <p>Hallo Tiry,</p><p>${m.snippet || 'hier ist deine Nachricht.'}</p><p><a href="https://example.com">Mehr erfahren</a></p>
        <img src="https://example.com/tracker.png" width="1" height="1"></td></tr></table>`,
        // Demo-Anhang zum Ausprobieren der Vorschau
        dateien: /Rechnung/i.test(betreff) ? [{ name: 'Rechnung.pdf', mime: 'application/octet-stream', daten: demoPdf(betreff) }] : undefined });
    }
  }
}

/** Welche Anhänge direkt angezeigt werden dürfen (sonst nur speichern). Gmail liefert Scans oft als „octet-stream“ – dann zählt die Endung. */
function anhangArt(mime: string, name: string): string | null {
  const m = mime.toLowerCase(), n = name.toLowerCase();
  if (m === 'application/pdf' || n.endsWith('.pdf')) return 'application/pdf';
  if (/^image\/(png|jpe?g|gif|webp|bmp)$/.test(m)) return m;
  if (/\.(png|jpe?g|gif|webp|bmp)$/.test(n)) return `image/${n.split('.').pop()!.replace('jpg', 'jpeg')}`;
  if (m === 'text/plain' || n.endsWith('.txt')) return 'text/plain; charset=utf-8';
  return null;
}

app.whenReady().then(() => {
  protocol.handle('tmail', async (req) => {
    const u = new URL(req.url);
    const sicher = { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline' data:; font-src data:; img-src data: tmail: https: http:", 'X-Content-Type-Options': 'nosniff' };
    if (u.host === 'mail') {
      const id = decodeURIComponent(u.pathname.slice(1));
      return new Response(mailDokument(id, u.searchParams.get('bilder') === '1', u.searchParams.get('sperre') === '1'), { headers: { 'Content-Type': 'text/html; charset=utf-8', ...sicher } });
    }
    if (u.host === 'vorschau') {
      return new Response(vorschauHtml, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data:" } });
    }
    if (u.host === 'anhang' && postfach) {
      const [, mailId, anhangId] = u.pathname.split('/').map(decodeURIComponent);
      const art = anhangArt(u.searchParams.get('mime') ?? '', u.searchParams.get('name') ?? '');
      if (!art) return new Response('', { status: 403 });
      const daten = Buffer.from(await postfach.anhang(mailId, { anhangId }));
      // PDF: eingebaute Chrome-Anzeige (ohne CSP, sonst bleibt sie leer); Bilder/Text: streng abgeschottet
      if (art === 'application/pdf') return new Response(daten, { headers: { 'Content-Type': art, 'X-Content-Type-Options': 'nosniff' } });
      return new Response(daten, { headers: { 'Content-Type': art, ...sicher } });
    }
    return new Response('', { status: 404 });
  });
});

/** Kleines echtes PDF für die Demo (eine Seite mit Text). */
function demoPdf(titel: string): Uint8Array {
  const text = titel.replace(/[()\\]/g, '').replace(/[^\x20-\x7e]/g, '?').slice(0, 60);
  const objekte = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const strom = `BT /F1 28 Tf 60 760 Td (Demo-Rechnung) Tj /F1 14 Tf 0 -40 Td (${text}) Tj ET`;
  objekte[3] = `<< /Length ${strom.length} >>\nstream\n${strom}\nendstream`;
  let pdf = '%PDF-1.4\n'; const pos: number[] = [];
  objekte.forEach((o, i) => { pos.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}
