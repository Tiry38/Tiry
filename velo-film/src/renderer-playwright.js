'use strict';
// Entwicklungs-Renderer: Film-Engine in Chromium (Playwright), Bild für Bild als JPEG. Die App nutzt renderer-electron.js.
const http = require('http'); const fs = require('fs'); const path = require('path');
const TYP = { html: 'text/html', js: 'text/javascript', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json' };

function server(filmDir, arbeit) {
  return new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
    const f = u === '/daten.js' ? path.join(arbeit, 'daten.js') : u.startsWith('/bilder/') ? path.join(arbeit, u) : path.join(filmDir, u);
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYP[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
    s.listen(0, '127.0.0.1', () => res(s)); });
}

module.exports = function playwrightRenderer() {
  return {
    async oeffne({ filmDir, arbeit, w, h, skala = 1 }) {
      const srv = await server(filmDir, arbeit); const { chromium } = require('playwright');
      const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: skala });
      p.on('pageerror', e => console.error('Seitenfehler:', e.message));
      await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?w=${w}&h=${h}&dpr=${skala}&cut=main`); await p.evaluate(() => window.__film.ready);
      return {
        info: () => p.evaluate(() => { const f = window.__film; return { TOTAL: f.TOTAL, scenes: f.scenes.map(s => ({ kind: s.kind, t0: s.t0, dur: s.dur, ti: s.ti })), ev: { caps: f.ev.caps, heads: f.ev.heads, sfx: f.ev.sfx, beam: f.ev.beam, color: f.ev.color } }; }),
        bild: async t => { await p.evaluate(t => window.__film.seek(t), t); return p.screenshot({ type: 'jpeg', quality: 95 }); },
        schliessen: async () => { await b.close(); srv.close(); }
      };
    }
  };
};
