#!/usr/bin/env node
/* Kleiner Testserver wie GitHub Pages (gzip für Text), für den Tempo-Vergleich vorher/nachher.
   Aufruf: node tools/tempo_server.js <ordner> <port> */
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const [dir, port] = [process.argv[2], +process.argv[3] || 8800];
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', txt: 'text/plain', xml: 'application/xml', bin: 'application/octet-stream' };
http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]);
  let f = path.join(dir, p);
  if (!f.startsWith(path.resolve(dir))) { r.writeHead(403); return r.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (_) { r.writeHead(404); return r.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    const x = path.extname(f).slice(1), h = { 'content-type': T[x] || 'application/octet-stream', 'cache-control': 'max-age=600' };
    if (/^(html|js|css|json|svg|txt|xml)$/.test(x) && /gzip/.test(q.headers['accept-encoding'] || '')) { d = zlib.gzipSync(d, { level: 6 }); h['content-encoding'] = 'gzip'; }
    r.writeHead(200, h); r.end(d);
  });
}).listen(port, () => console.log('Testserver ' + dir + ' auf ' + port));
