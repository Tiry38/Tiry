#!/usr/bin/env node
/* Tempo-Messung wie Google (Labor): Handy, Slow-4G, Prozessor 4× gebremst. Misst LCP, CLS, Bytes bis LCP und das LCP-Element.
   Aufruf: node tools/tempo_messen.js <url> [wiederholungen=3] [--json]
   Ergebnis: Median je Seite. Wird vom Tempo-Wächter (.github/workflows/homepage-tempo.yml) vor und nach einer Änderung benutzt. */
const { chromium, devices } = require('playwright');
const url = process.argv[2], N = +process.argv[3] || 3, JS = process.argv.includes('--json');
if (!url) { console.error('Aufruf: node tools/tempo_messen.js <url> [n]'); process.exit(2); }
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
(async () => {
  const b = await chromium.launch(), R = [];
  for (let i = 0; i < N; i++) {
    const c = await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
    const p = await c.newPage(), s = await c.newCDPSession(p);
    await s.send('Network.enable'); await s.send('Network.setCacheDisabled', { cacheDisabled: true });
    await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await s.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0; s.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
    await p.addInitScript(() => {
      window.__v = { lcp: 0, el: '', cls: 0, b: 0 };
      new PerformanceObserver(l => { for (const e of l.getEntries()) { __v.lcp = e.startTime; const n = e.element; __v.el = n ? (n.tagName + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.split(' ').slice(0, 2).join('.') : '') + (e.url ? ' ' + e.url.split('/').pop().slice(0, 50) : '')) : ''; __v.sz = e.size; } }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) __v.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    const u = url + (url.includes('?') ? '&' : '?') + 'noan&tm=' + Date.now() + i;
    const t0 = Date.now();
    await p.goto(u, { waitUntil: 'load', timeout: 120000 }).catch(() => {});
    await p.waitForTimeout(4000);
    const v = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return Object.assign({}, __v, { fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0, ttfb: n ? n.responseStart : 0 }); });
    R.push(Object.assign(v, { bytes, load: Date.now() - t0 }));
    await c.close();
  }
  await b.close();
  const o = { url, n: N, lcp: Math.round(med(R.map(r => r.lcp))), fcp: Math.round(med(R.map(r => r.fcp))), cls: +med(R.map(r => r.cls)).toFixed(3), kb: Math.round(med(R.map(r => r.bytes)) / 1024), el: R[R.length - 1].el, alle: R.map(r => Math.round(r.lcp)) };
  if (JS) console.log(JSON.stringify(o)); else console.log(`${url}\n  LCP ${o.lcp} ms (${o.alle.join(', ')}) · FCP ${o.fcp} ms · CLS ${o.cls} · ${o.kb} KB geladen\n  LCP-Element: ${o.el}`);
})().catch(e => { console.error(e); process.exit(1); });
