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

const STIMMEN = ['Charon', 'Achird', 'Sulafat', 'Aoede', 'Kore', 'Leda'];
const zaehlerDatei = () => path.join(daten(), 'google-zeichen.json');
function schluessel() { // Google-Schlüssel liegt nur verschlüsselt (Windows-Benutzerkonto) in den Einstellungen
  if (process.env.GOOGLE_TTS_KEY) return process.env.GOOGLE_TTS_KEY; const e = einst().googleSchluessel; if (!e) return '';
  try { return safeStorage.decryptString(Buffer.from(e, 'base64')); } catch (_) { return ''; } }
function sprecherCfg() { const k = schluessel(); return k ? { schluessel: k, stimme: einst().stimme || 'Charon', zaehlerDatei: zaehlerDatei() } : null; }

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
ipcMain.handle('sprecher', () => { const { zaehlerLesen, GRENZE } = require('./tts-google'); return { aktiv: !!schluessel(), stimme: einst().stimme || 'Charon', stimmen: STIMMEN, zeichen: zaehlerLesen(zaehlerDatei()).zeichen, grenze: GRENZE }; });
ipcMain.handle('sprecher-speichern', (_e, d) => { const e = einst();
  if (d && typeof d.stimme === 'string' && STIMMEN.includes(d.stimme)) e.stimme = d.stimme;
  if (d && typeof d.schluessel === 'string') { const k = d.schluessel.trim();
    if (!k) delete e.googleSchluessel; else { if (!/^[\w-]{20,80}$/.test(k)) return { ok: false, fehler: 'Das sieht nicht wie ein Google-API-Schlüssel aus.' };
      if (!safeStorage.isEncryptionAvailable()) return { ok: false, fehler: 'Verschlüsselung auf diesem PC nicht verfügbar.' };
      e.googleSchluessel = safeStorage.encryptString(k).toString('base64'); } }
  speichere(e); return { ok: true }; });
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
  if (app.isPackaged) { try { const { autoUpdater } = require('electron-updater'); autoUpdater.checkForUpdatesAndNotify().catch(() => {}); } catch (_) {} }
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
