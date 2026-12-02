'use strict';
// KI-Schärfung lokal: Real-ESRGAN x4 (ONNX) auf dem PC. Grafikkarte über DirectML (Windows), sonst Prozessor.
// Eingang: PNG mit Transparenz (Konfigurator-Rendering, ~1242 px). Ausgang: PNG x4 (~4968 px), Kanten sauber freigestellt.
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

async function hochrechnen(rgb, w, h, melde) {
  const T = 192, P = 10, S = 4, W4 = w * S, H4 = h * S; const out = new Float32Array(W4 * H4 * 3);
  const kacheln = []; for (let y0 = 0; y0 < h; y0 += T) for (let x0 = 0; x0 < w; x0 += T) kacheln.push([x0, y0]);
  let k = 0;
  for (const [x0, y0] of kacheln) {
    const xa = Math.max(0, x0 - P), ya = Math.max(0, y0 - P), xb = Math.min(w, x0 + T + P), yb = Math.min(h, y0 + T + P); const tw = xb - xa, th = yb - ya;
    const inp = new Float32Array(3 * tw * th);
    for (let c = 0; c < 3; c++) for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) inp[c * tw * th + y * tw + x] = rgb[((ya + y) * w + xa + x) * 3 + c];
    const r = await sess.run({ input: new ort.Tensor('float32', inp, [1, 3, th, tw]) }); const o = r[Object.keys(r)[0]].data; const ow = tw * S, oh = th * S;
    const ox = (x0 - xa) * S, oy = (y0 - ya) * S, cw = Math.min(T, w - x0) * S, ch = Math.min(T, h - y0) * S;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const di = ((y0 * S + y) * W4 + x0 * S + x) * 3, si = (oy + y) * ow + ox + x;
      out[di] = o[si]; out[di + 1] = o[ow * oh + si]; out[di + 2] = o[2 * ow * oh + si]; }
    melde && melde(++k / kacheln.length);
  }
  return out;
}

// Alpha bilinear x4 hochrechnen (Kanten bleiben weich, Rad sauber freigestellt)
function alphaHoch(a, w, h, S) {
  const W4 = w * S, H4 = h * S, out = new Float32Array(W4 * H4);
  for (let y = 0; y < H4; y++) { const fy = Math.min(h - 1, Math.max(0, (y + .5) / S - .5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W4; x++) { const fx = Math.min(w - 1, Math.max(0, (x + .5) / S - .5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      out[y * W4 + x] = (a[y0 * w + x0] * (1 - tx) + a[y0 * w + x1] * tx) * (1 - ty) + (a[y1 * w + x0] * (1 - tx) + a[y1 * w + x1] * tx) * ty; } }
  return out;
}

async function schaerfe(pngBuffer, modellDir, melde) {
  await laden(modellDir);
  const img = PNG.sync.read(pngBuffer); const { width: w, height: h } = img;
  const { rgb, a } = farbeAusdehnen(img.data, w, h);
  const up = await hochrechnen(rgb, w, h, melde); const ua = alphaHoch(a, w, h, 4);
  const W4 = w * 4, H4 = h * 4; const o = new PNG({ width: W4, height: H4 });
  for (let i = 0; i < W4 * H4; i++) { o.data[i * 4] = Math.round(Math.min(1, Math.max(0, up[i * 3])) * 255); o.data[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, up[i * 3 + 1])) * 255);
    o.data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, up[i * 3 + 2])) * 255); o.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, ua[i])) * 255); }
  return { png: PNG.sync.write(o, { colorType: 6, deflateLevel: 3 }), w: W4, h: H4, anbieter };
}

module.exports = { schaerfe };
