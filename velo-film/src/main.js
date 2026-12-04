'use strict';
// Velo-Film – Hauptprozess: Fenster, Velo-ID entgegennehmen, Film automatisch erstellen.
const { app, BrowserWindow, ipcMain, shell, dialog, safeStorage } = require('electron');
const path = require('path'); const fs = require('fs');
const { erstelle } = require('./ablauf');

if (!app.requestSingleInstanceLock()) app.quit();
app.commandLine.appendSwitch('force-device-scale-factor', '1');

const daten = () => app.getPath('userData');
const einstPfad = () => path.join(daten(), 'einstellungen.json');
function einst() { try { return JSON.parse(fs.readFileSync(einstPfad(), 'utf8')); } catch (_) { return {}; } }
function speichere(e) { fs.mkdirSync(daten(), { recursive: true }); fs.writeFileSync(einstPfad(), JSON.stringify(e, null, 1)); }
function ausgabeOrdner() { return einst().ausgabe || path.join(app.getPath('documents'), 'Velo-Film'); }
function ressourcen(...p) { return app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(__dirname, '..', ...p); }
function ffmpegPfad() { let p = require('ffmpeg-static'); return app.isPackaged ? p.replace('app.asar', 'app.asar.unpacked') : p; }

// Alle deutschen Chirp-3-HD-Stimmen (Stand Google-Liste 12/2026), m = männlich, w = weiblich
const STIMMEN_MW = { m: ['Charon', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Enceladus', 'Fenrir', 'Iapetus', 'Orus', 'Puck', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Umbriel', 'Zubenelgenubi'],
  w: ['Achernar', 'Aoede', 'Autonoe', 'Callirrhoe', 'Despina', 'Erinome', 'Gacrux', 'Kore', 'Laomedeia', 'Leda', 'Pulcherrima', 'Sulafat', 'Vindemiatrix', 'Zephyr'] };
const STIMMEN = [...STIMMEN_MW.m, ...STIMMEN_MW.w];
const PROBE = 'Hallo! Das ist dein neues E-Bike von Velo de Ville, genau so, wie du es konfiguriert hast. Der Bosch Performance Line CX Motor schiebt dich mit 85 Newtonmeter kraftvoll den Berg hinauf.';
const zaehlerDatei = () => path.join(daten(), 'google-zeichen.json');
function schluessel() { // Google-Schlüssel liegt nur verschlüsselt (Windows-Benutzerkonto) in den Einstellungen
  if (process.env.GOOGLE_TTS_KEY) return process.env.GOOGLE_TTS_KEY; const e = einst().googleSchluessel; if (!e) return '';
  try { return safeStorage.decryptString(Buffer.from(e, 'base64')); } catch (_) { return ''; } }
const G = require('./tts-gemini');
const gemZaehler = () => path.join(daten(), 'gemini-anfragen.json');
function gemSchluessel() { // Gemini-Schlüssel (AI Studio), ebenfalls nur verschlüsselt gespeichert
  if (process.env.GEMINI_KEY) return process.env.GEMINI_KEY; const e = einst().geminiSchluessel; if (!e) return '';
  try { return safeStorage.decryptString(Buffer.from(e, 'base64')); } catch (_) { return ''; } }
// Gewählte Stimme: Standard ist die Gemini-Stimme G4 (Tiry 04.12.2026), sobald ein Gemini-Schlüssel da ist
function gewaehlt() { const s = einst().stimme; if (s && (STIMMEN.includes(s) || G.istGemini(s))) return s; return gemSchluessel() ? G.STANDARD : 'Charon'; }
function sprecherCfg() { const k = schluessel(), gk = gemSchluessel(), st = gewaehlt(); if (!k && !gk) return null;
  return { schluessel: k, stimme: STIMMEN.includes(st) ? st : 'Charon', zaehlerDatei: zaehlerDatei(),
    gemini: gk && G.istGemini(st) ? { schluessel: gk, stimme: st, zaehlerDatei: gemZaehler() } : null }; }
function sauber(k) { return String(k || '').replace(/[\s"'„“”‚‘’]/g, ''); }
function pruefeKey(k) { if (!/^[\w.-]{20,200}$/.test(k)) return 'Das sieht nicht wie ein Google-API-Schlüssel aus.'; if (!safeStorage.isEncryptionAvailable()) return 'Verschlüsselung auf diesem PC nicht verfügbar.'; return ''; }

let win = null, laeuft = false;
function fenster() {
  win = new BrowserWindow({ width: 1180, height: 780, minWidth: 900, minHeight: 640, backgroundColor: '#121214', title: 'Velo-Film', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.on('close', e => { if (laeuft && dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Weiter erstellen', 'Trotzdem beenden'], defaultId: 0, message: 'Ein Film wird gerade erstellt. Wirklich beenden?' }) === 0) e.preventDefault(); });
}

function liste() {
  const o = ausgabeOrdner(); if (!fs.existsSync(o)) return [];
  return fs.readdirSync(o).filter(d => /^V\d{2}-ID-/i.test(d)).map(d => { const dir = path.join(o, d); const mp4 = fs.readdirSync(dir).find(f => f.endsWith('.mp4'));
    return { id: d, ordner: dir, video: mp4 ? path.join(dir, mp4) : null, zeit: fs.statSync(dir).mtimeMs, name: mp4 ? mp4.replace(/_V\d{2}-ID.*$/, '').replace(/-/g, ' ') : '' }; })
    .sort((a, b) => b.zeit - a.zeit).slice(0, 30);
}

ipcMain.handle('liste', () => liste());
ipcMain.handle('ordner', () => ausgabeOrdner());
ipcMain.handle('ordner-waehlen', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: ausgabeOrdner() });
  if (!r.canceled && r.filePaths[0]) { const e = einst(); e.ausgabe = r.filePaths[0]; speichere(e); } return ausgabeOrdner(); });
ipcMain.handle('oeffnen', (_e, p) => { if (typeof p === 'string' && path.resolve(p).startsWith(path.resolve(ausgabeOrdner()))) shell.openPath(p); });
ipcMain.handle('zeigen', (_e, p) => { if (typeof p === 'string' && path.resolve(p).startsWith(path.resolve(ausgabeOrdner()))) shell.showItemInFolder(p); });
let updStatus = '', updater = null;
ipcMain.handle('neustart', () => { if (laeuft) return { ok: false, fehler: 'Erst nach dem laufenden Film.' }; if (updater) { setImmediate(() => updater.quitAndInstall(false, true)); return { ok: true }; } return { ok: false, fehler: 'Kein Update bereit.' }; });
ipcMain.handle('version', () => ({ version: app.getVersion(), update: updStatus }));
ipcMain.handle('sprecher', () => { const { zaehlerLesen, GRENZE } = require('./tts-google');
  return { aktiv: !!schluessel(), gemAktiv: !!gemSchluessel(), stimme: gewaehlt(), stimmen: { ...STIMMEN_MW, g: G.STIMMEN_GEMINI }, zeichen: zaehlerLesen(zaehlerDatei()).zeichen, grenze: GRENZE,
    gemHeute: G.zaehlerLesen(gemZaehler()).anfragen, gemGrenze: G.TAGESGRENZE }; });
ipcMain.handle('sprecher-speichern', (_e, d) => { const e = einst();
  if (d && typeof d.stimme === 'string' && (STIMMEN.includes(d.stimme) || G.istGemini(d.stimme))) e.stimme = d.stimme;
  if (d && typeof d.schluessel === 'string') { const k = sauber(d.schluessel);
    if (!k) delete e.googleSchluessel; else { const f = pruefeKey(k); if (f) return { ok: false, fehler: f }; e.googleSchluessel = safeStorage.encryptString(k).toString('base64'); } }
  if (d && typeof d.gemSchluessel === 'string') { const k = sauber(d.gemSchluessel);
    if (!k) delete e.geminiSchluessel; else { const f = pruefeKey(k); if (f) return { ok: false, fehler: f }; e.geminiSchluessel = safeStorage.encryptString(k).toString('base64'); if (!G.istGemini(e.stimme)) e.stimme = G.STANDARD; } }
  speichere(e); return { ok: true }; });
ipcMain.handle('stimme-probe', async (_e, stimme) => { // Probe wird pro Stimme nur einmal erzeugt und gespeichert (spart Gratis-Zeichen)
  const gemini = G.istGemini(stimme); if (!gemini && !STIMMEN.includes(stimme)) return { ok: false, fehler: 'Unbekannte Stimme' };
  const k = gemini ? gemSchluessel() : schluessel(); if (!k) return { ok: false, fehler: gemini ? 'Erst den Gemini-Schlüssel eintragen.' : 'Erst den Google-Schlüssel eintragen.' };
  const dir = path.join(daten(), 'stimmproben'); const f = path.join(dir, stimme + '.wav');
  try { if (!fs.existsSync(f)) { const { sprichGoogle } = require('./tts-google'); const { wav } = require('./tts');
      const a = gemini ? (await G.sprichGeminiAlle([PROBE], { schluessel: k, stimme, zaehlerDatei: gemZaehler() }))[0] : await sprichGoogle(PROBE, { schluessel: k, stimme, zaehlerDatei: zaehlerDatei() });
      fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, wav(a.samples, a.sr)); }
    return { ok: true, wav: fs.readFileSync(f).toString('base64') }; } catch (e) { return { ok: false, fehler: e.message }; } });
ipcMain.handle('start', async (_e, veloId) => {
  if (laeuft) return { ok: false, fehler: 'Es läuft bereits ein Film.' }; laeuft = true;
  const melde = m => { if (process.env.VELO_FILM_AUTOSTART) console.log(`[${Math.round(m.p * 100)}%] ${m.txt}`); if (win && !win.isDestroyed()) win.webContents.send('fortschritt', m); };
  try {
    const r = await erstelle({ veloId, treiber: require('./treiber-electron')(), renderer: require('./renderer-electron')(), ffmpeg: ffmpegPfad(),
      modellDir: ressourcen('modelle'), ausgabeDir: ausgabeOrdner(), melde, sprecherCfg: sprecherCfg() });
    if (!process.env.VELO_FILM_BEHALTEN) fs.rmSync(path.join(r.ordner, 'arbeit', 'bilder'), { recursive: true, force: true });
    return { ok: true, ...r };
  } catch (e) { console.error(e); return { ok: false, fehler: e.message }; } finally { laeuft = false; if (process.env.VELO_FILM_AUTOSTART) setTimeout(() => app.exit(0), 3000); }
});

app.whenReady().then(() => {
  fenster();
  if (process.env.VELO_FILM_AUTOSTART) win.webContents.once('did-finish-load', () => win.webContents.executeJavaScript(`document.querySelector('#id').value=${JSON.stringify(process.env.VELO_FILM_AUTOSTART)};document.querySelector('#go').click()`));
  if (app.isPackaged) { try { const { autoUpdater } = require('electron-updater'); updater = autoUpdater;
    const melde = t => { updStatus = t; if (win && !win.isDestroyed()) win.webContents.send('update', t); };
    autoUpdater.on('checking-for-update', () => melde('Suche Update …'));
    autoUpdater.on('update-not-available', () => melde('aktuell'));
    autoUpdater.on('download-progress', p => melde(`Lade Update … ${Math.round(p.percent || 0)} %`));
    autoUpdater.on('update-downloaded', i => melde(`Update ${i.version} bereit`));
    autoUpdater.on('error', () => melde(''));
    autoUpdater.checkForUpdatesAndNotify().catch(() => {}); } catch (_) {} }
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
