// Bilder rendern: node tools/render.js <dpr> <fps> <outdir> <workers> [vonSek] [bisSek]
// Jedes Bild ist eine reine Funktion der Zeit (seek) -> parallel und in Stücken renderbar.
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const [dpr, fps, outdir, workers = '3', von = '0', bis] = process.argv.slice(2);
const root = path.resolve(__dirname, '..'); fs.mkdirSync(outdir, { recursive: true });
const types = { html: 'text/html', js: 'text/javascript', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await chromium.launch({ args: ['--force-color-profile=srgb'] });
  const pr = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await pr.goto(url); await pr.evaluate(() => window.__film.ready);
  const T = await pr.evaluate(() => window.__film.TOTAL); await pr.close();
  const F = +fps, i0 = Math.round(+von * F), i1 = Math.min(Math.round((bis ? +bis : T) * F), Math.floor(T * F)); const K = +workers; let done = 0; const t0 = Date.now();
  await Promise.all([...Array(K)].map(async (_, k) => {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: +dpr }); p.on('pageerror', e => console.log('FEHLER', e.message));
    await p.goto(url); await p.evaluate(() => window.__film.ready);
    for (let i = i0 + k; i < i1; i += K) { const f = path.join(outdir, `f${String(i).padStart(6, '0')}.jpg`);
      if (fs.existsSync(f)) { done++; continue; }
      await p.evaluate(t => window.__film.seek(t), i / F); await p.screenshot({ path: f, type: 'jpeg', quality: 92 });
      if (++done % 600 === 0) console.log(`${done}/${i1 - i0} ${((Date.now() - t0) / done).toFixed(0)} ms/Bild`); }
  }));
  console.log('fertig', i1 - i0, 'Bilder in', ((Date.now() - t0) / 1000).toFixed(0), 's'); await b.close(); srv.close();
});
