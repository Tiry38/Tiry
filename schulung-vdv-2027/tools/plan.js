// Schreibt build/plan.json: Szenen mit absoluten Zeiten (aus der Engine) + Drehbuch-Felder für Ton und Untertitel.
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const root = path.resolve(__dirname, '..');
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200); r.end(d); }); });
srv.listen(0, async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.evaluate(() => window.__film.ready);
  const r = await p.evaluate(() => ({ T: window.__film.TOTAL, szenen: window.__film.szenen, db: window.DREHBUCH.szenen.map(s => ({ id: s.id, klick: (s.klick || []).map(c => c.o !== undefined && c.o !== null), marken: (s.marken || []).length, sprich: s.sprich })) }));
  r.szenen.forEach((s, i) => Object.assign(s, r.db[i])); delete r.db;
  fs.writeFileSync(path.join(root, 'build', 'plan.json'), JSON.stringify(r, null, 1)); console.log('Plan', (r.T / 60).toFixed(2), 'Min.', r.szenen.length, 'Szenen');
  await b.close(); srv.close(); });
