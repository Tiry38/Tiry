'use strict';
// KI-Schärfung lokal: Real-ESRGAN x4 (ONNX) auf dem PC. Grafikkarte über DirectML (Windows), sonst Prozessor.
// Eingang: PNG mit Transparenz (Konfigurator-Rendering in Original-Auflösung, ~1650 px). KI x4, dann Supersampling auf 4968 px, Kanten scharf freigestellt.
const ort = require('onnxruntime-node');
const { PNG } = require('pngjs');
const path = require('path');

let sess = null, anbieter = 'cpu';
async function laden(modellDir) {
  if (sess) return;
  const p = path.join(modellDir, 'realesrgan_x4plus.onnx');
  const versuche = process.platform === 'win32' ? [['dml'], ['cpu']] : [['cpu']];
  for (const ep of versuche) {
    try { sess = await ort.InferenceSession.create(p, { executionProviders: ep, graphOptimizationLevel: 'all' }); anbieter = ep[0]; return; } catch (_) { /* nächster */ }
  }
  throw new Error('KI-Schärfung konnte nicht gestartet werden.');
}

// Farbe in transparente Bereiche ausdehnen, damit beim Hochrechnen keine dunklen Säume entstehen
function farbeAusdehnen(rgba, w, h) {
  const n = w * h, rgb = new Float32Array(n * 3), a = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = rgba[i * 4 + 3] / 255; rgb[i * 3] = rgba[i * 4] / 255; rgb[i * 3 + 1] = rgba[i * 4 + 1] / 255; rgb[i * 3 + 2] = rgba[i * 4 + 2] / 255; }
  const fest = new Uint8Array(n); for (let i = 0; i < n; i++) fest[i] = a[i] > 0.02 ? 1 : 0;
  // mehrfaches Nachbar-Auffüllen (schnell, reicht für Säume)
  for (let pass = 0; pass < 24; pass++) {
    let neu = 0; const f2 = fest.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (fest[i]) continue; let r = 0, g = 0, b = 0, c = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (fest[j]) { r += rgb[j * 3]; g += rgb[j * 3 + 1]; b += rgb[j * 3 + 2]; c++; } }
      if (c) { rgb[i * 3] = r / c; rgb[i * 3 + 1] = g / c; rgb[i * 3 + 2] = b / c; f2[i] = 1; neu++; }
    }
    fest.set(f2); if (!neu) break;
  }
  return { rgb, a };
}

// Letztes Bild merken: Zwischen zwei Konfigurationsschritten ändert sich meist nur ein Bauteil.
// Kacheln mit identischem Eingang (inkl. Rand) liefern exakt dasselbe Ergebnis und werden übernommen statt neu berechnet.
let letztes = null;
function gleich(a, b, w, xa, xb, ya, yb) { for (let y = ya; y < yb; y++) { const o = (y * w + xa) * 3, e = (y * w + xb) * 3; for (let i = o; i < e; i++) if (a[i] !== b[i]) return false; } return true; }

async function hochrechnen(rgb, w, h, melde) {
  const T = 192, P = 10, S = 4, W4 = w * S, H4 = h * S; const out = new Float32Array(W4 * H4 * 3);
  const kacheln = []; for (let y0 = 0; y0 < h; y0 += T) for (let x0 = 0; x0 < w; x0 += T) kacheln.push([x0, y0]);
  const vor = letztes && letztes.w === w && letztes.h === h ? letztes : null;
  let k = 0, neu = 0;
  for (const [x0, y0] of kacheln) {
    const xa = Math.max(0, x0 - P), ya = Math.max(0, y0 - P), xb = Math.min(w, x0 + T + P), yb = Math.min(h, y0 + T + P); const tw = xb - xa, th = yb - ya;
    if (vor && gleich(rgb, vor.rgb, w, xa, xb, ya, yb)) { const cw = Math.min(T, w - x0) * S, ch = Math.min(T, h - y0) * S;
      for (let y = 0; y < ch; y++) { const o = ((y0 * S + y) * W4 + x0 * S) * 3; out.set(vor.up.subarray(o, o + cw * 3), o); }
      melde && melde(++k / kacheln.length); continue; }
    neu++;
    const inp = new Float32Array(3 * tw * th);
    for (let c = 0; c < 3; c++) for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) inp[c * tw * th + y * tw + x] = rgb[((ya + y) * w + xa + x) * 3 + c];
    const r = await sess.run({ input: new ort.Tensor('float32', inp, [1, 3, th, tw]) }); const o = r[Object.keys(r)[0]].data; const ow = tw * S, oh = th * S;
    const ox = (x0 - xa) * S, oy = (y0 - ya) * S, cw = Math.min(T, w - x0) * S, ch = Math.min(T, h - y0) * S;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const di = ((y0 * S + y) * W4 + x0 * S + x) * 3, si = (oy + y) * ow + ox + x;
      out[di] = o[si]; out[di + 1] = o[ow * oh + si]; out[di + 2] = o[2 * ow * oh + si]; }
    melde && melde(++k / kacheln.length);
  }
  letztes = { w, h, rgb, up: out, neu, gesamt: kacheln.length };
  return out;
}

// Alpha bikubisch x4 + Kantenstraffung: Rad messerscharf freigestellt, ohne Treppen
function kubisch(t) { const a = -0.5, x = Math.abs(t); return x <= 1 ? (a + 2) * x ** 3 - (a + 3) * x ** 2 + 1 : x < 2 ? a * x ** 3 - 5 * a * x ** 2 + 8 * a * x - 4 * a : 0; }
function alphaHoch(a, w, h, S) {
  const W4 = w * S, H4 = h * S, zw = new Float32Array(W4 * h), out = new Float32Array(W4 * H4);
  const gew = []; for (let k = 0; k < S; k++) { const f = (k + .5) / S - .5, b = Math.floor(f), t = f - b; gew.push({ b, w: [kubisch(1 + t), kubisch(t), kubisch(1 - t), kubisch(2 - t)] }); }
  for (let y = 0; y < h; y++) for (let x = 0; x < W4; x++) { const { b, w: ww } = gew[x % S]; const bx = Math.floor(x / S) + b; let v = 0;
    for (let j = 0; j < 4; j++) v += ww[j] * a[y * w + Math.min(w - 1, Math.max(0, bx - 1 + j))]; zw[y * W4 + x] = v; }
  for (let y = 0; y < H4; y++) { const { b, w: ww } = gew[y % S]; const by = Math.floor(y / S) + b;
    for (let x = 0; x < W4; x++) { let v = 0; for (let j = 0; j < 4; j++) v += ww[j] * zw[Math.min(h - 1, Math.max(0, by - 1 + j)) * W4 + x];
      v = Math.min(1, Math.max(0, (v - .5) * 1.7 + .5)); out[y * W4 + x] = v; } }
  return out;
}

// Hochwertig verkleinern (Dreiecksfilter, Supersampling), Kanäle verschachtelt
function verkleinern(src, w, h, c, nw, nh) {
  const zw = new Float32Array(nw * h * c), out = new Float32Array(nw * nh * c);
  const achse = (n, nn) => { const s = n / nn, r = Math.max(1, s); const L = []; for (let i = 0; i < nn; i++) { const m = (i + .5) * s - .5, a = Math.ceil(m - r), b = Math.floor(m + r); const idx = [], ws = []; let sum = 0;
      for (let k = a; k <= b; k++) { const ww = Math.max(0, 1 - Math.abs(k - m) / r); if (ww <= 0) continue; idx.push(Math.min(n - 1, Math.max(0, k))); ws.push(ww); sum += ww; } L.push({ idx, ws: ws.map(x => x / sum) }); } return L; };
  const ax = achse(w, nw), ay = achse(h, nh);
  for (let y = 0; y < h; y++) for (let x = 0; x < nw; x++) { const { idx, ws } = ax[x]; for (let ch = 0; ch < c; ch++) { let v = 0; for (let k = 0; k < idx.length; k++) v += ws[k] * src[(y * w + idx[k]) * c + ch]; zw[(y * nw + x) * c + ch] = v; } }
  for (let y = 0; y < nh; y++) { const { idx, ws } = ay[y]; for (let x = 0; x < nw; x++) for (let ch = 0; ch < c; ch++) { let v = 0; for (let k = 0; k < idx.length; k++) v += ws[k] * zw[(idx[k] * nw + x) * c + ch]; out[(y * nw + x) * c + ch] = v; } }
  return out;
}

const ZIELBREITE = 4968; // reicht für alle Zoom-Stufen im Film, schont Speicher
async function schaerfe(pngBuffer, modellDir, melde) {
  await laden(modellDir);
  const img = PNG.sync.read(pngBuffer); const { width: w, height: h } = img;
  const { rgb, a } = farbeAusdehnen(img.data, w, h);
  let up = await hochrechnen(rgb, w, h, melde); let ua = alphaHoch(a, w, h, 4);
  let W4 = w * 4, H4 = h * 4;
  if (W4 > ZIELBREITE * 1.05) { const nw = ZIELBREITE, nh = Math.round(H4 * nw / W4); up = verkleinern(up, W4, H4, 3, nw, nh); ua = verkleinern(ua, W4, H4, 1, nw, nh); W4 = nw; H4 = nh; }
  const o = new PNG({ width: W4, height: H4 });
  for (let i = 0; i < W4 * H4; i++) { o.data[i * 4] = Math.round(Math.min(1, Math.max(0, up[i * 3])) * 255); o.data[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, up[i * 3 + 1])) * 255);
    o.data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, up[i * 3 + 2])) * 255); o.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, ua[i])) * 255); }
  return { png: PNG.sync.write(o, { colorType: 6, deflateLevel: 3 }), w: W4, h: H4, anbieter, kacheln: letztes ? letztes.neu + '/' + letztes.gesamt : '' };
}

module.exports = { schaerfe };
