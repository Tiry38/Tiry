#!/usr/bin/env node
/* Tempo-Spur (Tiry 02.12.2026: „der Wächter soll es so gut hinbekommen wie Claude im Chat“):
   Zeigt für EINE Seite einer gebauten Live-Fassung, WARUM das Hauptbild (LCP) spät kommt – unter denselben Handy-Bedingungen
   wie tools/tempo_messen.js (Pixel 7, Slow-4G 1,6 Mbit/s + 150 ms, Prozessor 4×).
   Ausgabe:
   1. Wasserfall: Start/Ende (ms), KB, Priorität, Datei – alles, was VOR dem Hauptbild fertig wird, teilt sich mit ihm die Leitung.
   2. Seiten-HTML aufgeschlüsselt (gepackt): CSS, CSS-Kommentare, eingebettete Bilder (base64), JSON-Daten, Inline-SVG,
      und wie viel HTML vor dem Hauptbild-Tag steht.
   Faustregel bei Slow-4G: 100 KB weniger vor dem Hauptbild ≈ 0,5 s schneller.
   Aufruf: node tools/tempo_spur.js <live-ordner> [pfad=/] */
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), zlib = require('zlib'), net = require('net');
const dir = process.argv[2], seite = (process.argv[3] || '/').replace(/^\/?/, '/');
if (!dir) { console.error('Aufruf: node tools/tempo_spur.js <live-ordner> [pfad=/]'); process.exit(2); }
const gz = t => Math.round(zlib.gzipSync(Buffer.from(t)).length / 1024);
const frei = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

function html_aufschluesseln(datei) {
  const s = fs.readFileSync(datei, 'utf8');
  const style = [...s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('');
  const kommentare = (style.match(/\/\*[\s\S]*?\*\//g) || []).join('');
  const b64 = (s.match(/data:[a-z/+]+;base64,[A-Za-z0-9+/=]{2000,}/g) || []);
  const json = [...s.matchAll(/<script[^>]*type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('');
  const svg = (s.match(/<svg\b[\s\S]*?<\/svg>/g) || []).join('');
  console.log(`\nHTML ${seite}: ${Math.round(s.length / 1024)} KB roh · ${gz(s)} KB gepackt`);
  console.log(`  CSS ${gz(style)} KB (davon Kommentare ${gz(kommentare)} KB) · base64-Bilder ${b64.length} Stück ${gz(b64.join(''))} KB · JSON ${gz(json)} KB · Inline-SVG ${gz(svg)} KB`);
  return s;
}

(async () => {
  const port = await frei();
  const srv = spawn('node', [path.join(__dirname, 'tempo_server.js'), dir, String(port)], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  try {
    const c = await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
    const p = await c.newPage(), s = await c.newCDPSession(p);
    await s.send('Network.enable'); await s.send('Network.setCacheDisabled', { cacheDisabled: true });
    await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await s.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const R = {}; let t0 = 0;
    s.on('Network.requestWillBeSent', e => { if (!t0) t0 = e.timestamp; R[e.requestId] = { u: e.request.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 80), st: e.timestamp, pr: e.request.initialPriority }; });
    s.on('Network.loadingFinished', e => { const r = R[e.requestId]; if (r) { r.en = e.timestamp; r.kb = Math.round(e.encodedDataLength / 1024); } });
    await p.addInitScript(() => {
      window.__l = { t: 0, el: '' };
      new PerformanceObserver(l => { for (const e of l.getEntries()) { __l.t = e.startTime; __l.el = (e.element ? e.element.tagName + '.' + (e.element.className || '') : '') + ' ' + (e.url || '').split('/').pop(); } }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    await p.goto(`http://127.0.0.1:${port}${seite}?noan`, { waitUntil: 'load', timeout: 120000 }).catch(() => {});
    await p.waitForTimeout(3000);
    const l = await p.evaluate(() => __l);
    console.log(`LCP ${Math.round(l.t)} ms · Element: ${l.el}`);
    console.log('Start  Ende     KB  Priorität  Datei   (* = vor dem Hauptbild fertig → teilt sich die Leitung mit ihm)');
    Object.values(R).filter(r => r.en).sort((a, b) => a.st - b.st).slice(0, 30).forEach(r => {
      const st = Math.round((r.st - t0) * 1000), en = Math.round((r.en - t0) * 1000);
      console.log(`${String(st).padStart(5)} ${String(en).padStart(5)} ${String(r.kb).padStart(6)}  ${(r.pr || '').padEnd(9)} ${en <= l.t ? '*' : ' '} ${r.u}`);
    });
    const datei = path.join(dir, seite.replace(/\?.*$/, ''), 'index.html');
    if (fs.existsSync(datei)) {
      const h = html_aufschluesseln(datei);
      const name = (l.el.split(' ').pop() || '').trim();
      const i = name ? h.search(new RegExp('<img\\b[^>]*' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))) : -1;
      if (i > 0) console.log(`  vor dem Hauptbild-Tag: ${gz(h.slice(0, i))} KB gepackt (muss komplett ankommen, bevor das Bild gezeichnet werden kann)`);
    }
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
