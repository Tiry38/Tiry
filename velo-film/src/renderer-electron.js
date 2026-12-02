'use strict';
// Film-Engine unsichtbar rendern (Offscreen-Fenster) und Bild für Bild als JPEG liefern.
const { BrowserWindow } = require('electron');
const http = require('http'); const fs = require('fs'); const path = require('path');
const TYP = { html: 'text/html', js: 'text/javascript', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };

function server(filmDir, arbeit) {
  return new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
    const f = u === '/daten.js' ? path.join(arbeit, 'daten.js') : u.startsWith('/bilder/') ? path.join(arbeit, u) : path.join(filmDir, u);
    if (!path.resolve(f).startsWith(path.resolve(filmDir)) && !path.resolve(f).startsWith(path.resolve(arbeit))) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYP[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
    s.listen(0, '127.0.0.1', () => res(s)); });
}

module.exports = function electronRenderer() {
  return {
    async oeffne({ filmDir, arbeit, w, h, skala = 1 }) { // skala 2 = 4K (Layout 1920×1080, Pixel 3840×2160)
      const pw = w * skala, ph = h * skala;
      const srv = await server(filmDir, arbeit);
      const win = new BrowserWindow({ show: false, width: pw, height: ph, useContentSize: true, frame: false, webPreferences: { offscreen: true, backgroundThrottling: false, zoomFactor: skala } });
      win.webContents.setFrameRate(60);
      await win.loadURL(`http://127.0.0.1:${srv.address().port}/index.html?w=${w}&h=${h}&dpr=${skala}&cut=main`);
      win.webContents.setZoomFactor(skala);
      await win.webContents.executeJavaScript('window.__film.ready', true);
      const wc = win.webContents;
      // Aufwärmen: das erste Offscreen-Bild nach dem Laden ist leer – einmal verwerfen
      await wc.executeJavaScript('window.__film.seek(0); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))', true); await wc.capturePage({ x: 0, y: 0, width: pw, height: ph });
      return {
        info: () => wc.executeJavaScript(`(() => { const f = window.__film; return { TOTAL: f.TOTAL, scenes: f.scenes.map(s => ({ kind: s.kind, t0: s.t0, dur: s.dur, ti: s.ti })), ev: { caps: f.ev.caps, heads: f.ev.heads, sfx: f.ev.sfx, beam: f.ev.beam, color: f.ev.color } }; })()`, true),
        bild: async t => {
          await wc.executeJavaScript(`window.__film.seek(${t}); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`, true);
          const img = await wc.capturePage({ x: 0, y: 0, width: pw, height: ph });
          const s = img.getSize(); const out = (s.width !== pw || s.height !== ph) ? img.resize({ width: pw, height: ph, quality: 'best' }) : img;
          return out.toJPEG(95);
        },
        schliessen: async () => { if (!win.isDestroyed()) win.destroy(); srv.close(); }
      };
    }
  };
};
