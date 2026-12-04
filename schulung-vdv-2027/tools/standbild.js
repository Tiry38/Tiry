// node tools/standbild.js <sekunden...>  -> build/still_<t>.png (1920x1080), zum Prüfen
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const root = path.resolve(__dirname, '..'); const types = { html: 'text/html', js: 'text/javascript', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('KONSOLE', m.text()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.evaluate(() => window.__film.ready);
  const info = await p.evaluate(() => ({ T: window.__film.TOTAL, s: window.__film.szenen.map(s => [s.id, +s.t0.toFixed(1), +s.dauer.toFixed(1)]) }));
  console.log('Gesamt', (info.T / 60).toFixed(2), 'Min.'); if (process.env.LISTE) console.log(JSON.stringify(info.s));
  for (const a of process.argv.slice(2)) { let t = +a; if (/^s\w+(@[\d.]+)?$/.test(a)) { const [id, off] = a.split('@'); const sz = info.s.find(x => x[0] === id); t = sz[1] + (off ? +off : sz[2] * .8); }
    const t0 = Date.now(); await p.evaluate(t => window.__film.seek(t), t); await p.screenshot({ path: path.join(root, 'build', `still_${a}.png`) }); console.log(a, t.toFixed(1), Date.now() - t0, 'ms'); }
  await b.close(); srv.close(); });
