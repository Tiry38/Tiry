'use strict';
// Konfigurator-Zugriff in der App: unsichtbare Browserfenster mit eigener, flüchtiger Sitzung je Durchgang.
const { BrowserWindow } = require('electron');
let zaehler = 0;

function warteGeladen(wc, ms = 90000) {
  return new Promise((res, rej) => {
    const to = setTimeout(() => { aufraeumen(); rej(new Error('Die Seite von VELO DE VILLE antwortet nicht. Internet prüfen.')); }, ms);
    const ok = () => { aufraeumen(); setTimeout(res, 1200); };
    const fehl = (_e, code, txt, _u, main) => { if (main === false) return; aufraeumen(); rej(new Error('Seite konnte nicht geladen werden: ' + txt)); };
    function aufraeumen() { clearTimeout(to); wc.removeListener('did-finish-load', ok); wc.removeListener('did-fail-load', fehl); }
    wc.once('did-finish-load', ok); wc.on('did-fail-load', fehl);
  });
}

module.exports = function electronTreiber() {
  return {
    async neueSitzung() {
      const win = new BrowserWindow({ show: false, width: 1600, height: 1000, webPreferences: { partition: 'velo-film-' + (++zaehler) + '-' + Date.now(), contextIsolation: true, sandbox: true } });
      const wc = win.webContents;
      return {
        geheZu: async url => { const w = warteGeladen(wc); wc.loadURL(url).catch(() => {}); await w; },
        werte: code => wc.executeJavaScript(code, true),
        klickeText: t => wc.executeJavaScript(`(() => { const el = [...document.querySelectorAll('a,button,span,div')].find(e => e.children.length === 0 && e.textContent.trim() === ${JSON.stringify(t)}); if (el) el.click(); return !!el; })()`, true),
        warte: ms => new Promise(r => setTimeout(r, ms)), url: () => wc.getURL(), schliessen: async () => { if (!win.isDestroyed()) win.destroy(); }
      };
    },
    ende: async () => {}
  };
};
