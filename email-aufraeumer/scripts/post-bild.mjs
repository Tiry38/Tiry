// Erzeugt das bewegte Kopfbild der Mail-Vorlage „Nachtsee“ (animiertes GIF – das einzige Bewegtbild, das in Gmail,
// Apple Mail, Outlook und Handy-Apps gleichermaßen läuft). Ohne Bibliothek: Szene pixelweise gerechnet,
// mit festem Farbsatz + geordnetem Dithering (gewollte Körnung), eigener GIF/LZW-Kodierer, nur geänderte Bildteile je Bild.
//
// Szene: Nacht über einem stillen See. Am Horizont stehen fünf Lichtsäulen in Tirys Spektrum-Farben (wie das Programm-Logo –
// und wie Bissanzeiger am Wasser bei Nacht). Sie atmen langsam, ihr Spiegelbild zittert in den Wellen, Nebel zieht durch.
// Aufruf: node scripts/post-bild.mjs  → web/public/post/nachtsee.gif
import fs from 'node:fs';
import path from 'node:path';

const W = 600, H = 300, N = 30, DELAY = 10; // 30 Bilder × 100 ms = 3 s, nahtlose Schleife
const HORIZONT = 168;
const SPEKTRUM = [[95, 211, 138], [79, 195, 184], [246, 201, 69], [245, 154, 60], [236, 90, 63]];
const TINTE = [9, 11, 15];

// ---------- Farbsatz (127 Farben + 1 durchsichtig) ----------
const pal = [];
for (let i = 0; i < 22; i++) { const t = i / 21; pal.push([TINTE[0] + t * 40, TINTE[1] + t * 44, TINTE[2] + t * 54].map(Math.round)); } // Nacht-Blau-Rampe
for (const f of SPEKTRUM) for (let i = 1; i <= 21; i++) {
  const t = i / 21; // dunkel → Farbe → fast Weiß (heller Kern)
  const c = t < 0.75 ? f.map((v, k) => TINTE[k] + (v - TINTE[k]) * (t / 0.75)) : f.map((v) => v + (250 - v) * ((t - 0.75) / 0.25) * 0.85);
  pal.push(c.map(Math.round));
}
while (pal.length < 127) pal.push([235, 232, 226]);
const TRANSP = 127; pal.push([0, 0, 0]);

const cache = new Map();
function naechste(r, g, b) {
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
  let i = cache.get(k); if (i !== undefined) return i;
  let best = 0, bd = Infinity;
  for (let j = 0; j < 127; j++) { const p = pal[j]; const d = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11; if (d < bd) { bd = d; best = j; } }
  cache.set(k, best); return best;
}

// ---------- Hilfen ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 22);
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
// periodisches Wert-Rauschen (Periode px in x) – damit der Nebel nahtlos weiterzieht
function rausch(x, y, px) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const s = (t) => t * t * (3 - 2 * t);
  const v = (a, b) => hash(((a % px) + px) % px, b);
  const o = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * s(fx);
  const u = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * s(fx);
  return o + (u - o) * s(fy);
}
const sterne = Array.from({ length: 70 }, (_, i) => ({ x: Math.floor(hash(i, 1) * W), y: Math.floor(hash(i, 2) * (HORIZONT - 40)), h: hash(i, 3) }));

// Lichtsäulen – asymmetrisch rechts vom Goldenen Schnitt, Höhen wie das Logo
const SAEULEN = [46, 30, 40, 20, 34].map((h, i) => ({ x: 372 + i * 30, h: h * 2.3, f: SPEKTRUM[i], ph: i * 1.3 }));

function bild(t) { // t = 0..1
  const a = t * Math.PI * 2;
  const px = new Float32Array(W * H * 3);
  const hoehe = SAEULEN.map((s) => s.h * (0.82 + 0.18 * Math.sin(a + s.ph)));
  for (let y = 0; y < H; y++) {
    const wasser = y >= HORIZONT;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      // Grund: Himmel wird zum Horizont hin heller, Wasser dunkler
      let r, g, b;
      if (!wasser) { const k = Math.pow(y / HORIZONT, 2.2); r = TINTE[0] + k * 14; g = TINTE[1] + k * 17; b = TINTE[2] + k * 24; }
      else { const k = 1 - (y - HORIZONT) / (H - HORIZONT); r = TINTE[0] + k * 8; g = TINTE[1] + k * 10; b = TINTE[2] + k * 15; }
      // Horizontlinie: hauchdünnes warmes Licht
      const dh = Math.abs(y - HORIZONT + 0.5);
      if (dh < 3) { const k = (1 - dh / 3) ** 2 * 26; r += k * 1.2; g += k; b += k * 0.8; }
      // Lichtsäulen + Spiegelung
      for (let i = 0; i < SAEULEN.length; i++) {
        const s = SAEULEN[i];
        let sx = x, sy = y, staerke = 1;
        if (wasser) {
          const tiefe = y - HORIZONT;
          // Wellen: Versatz wächst mit der Tiefe, wandert mit der Zeit (nahtlos)
          sx = x + Math.sin(tiefe * 0.55 - a * 2 + i) * (1 + tiefe * 0.09) + Math.sin(tiefe * 0.13 + a) * tiefe * 0.05;
          sy = HORIZONT - tiefe * 0.62;
          // Spiegelbild in waagerechte Streifen zerbrochen
          const zufall = rausch(x / 7, tiefe / 2.2, 1000) * 3.2; // unregelmäßige Wellenkämme
          staerke = 0.6 * Math.max(0, Math.sin(tiefe * 0.8 - a * 3 + i * 0.7 + zufall) * 0.65 + 0.5) * Math.exp(-tiefe / 140);
        }
        const oben = HORIZONT - hoehe[i];
        const dx = sx - s.x;
        const kern = Math.exp(-(dx * dx) / 9); // schmaler heller Kern
        const glanz = Math.exp(-(dx * dx) / 220) * 0.35; // weiter Schein
        // weiche Spitze: Kern und Schein laufen über der Säule weich aus
        const u = sy < oben ? oben - sy : 0;
        const kk = kern * Math.exp(-(u * u) / 90) * staerke;
        const v = kk + glanz * Math.exp(-(u * u) / 450) * staerke;
        if (v < 0.004) continue;
        r += s.f[0] * v * 1.15; g += s.f[1] * v * 1.15; b += s.f[2] * v * 1.15;
        if (kk > 0.75) { const w = (kk - 0.75) * 260; r += w; g += w; b += w; } // weißer Kern
      }
      // Sterne (nur Himmel, sehr leise, flackern)
      if (!wasser) for (const st of sterne) if (st.x === x && st.y === y) { const k = 30 + 50 * (0.5 + 0.5 * Math.sin(a * 2 + st.h * 9)) * st.h; r += k; g += k; b += k * 1.1; }
      // Nebel über dem Wasser, zieht nach rechts
      const nb = Math.exp(-((y - HORIZONT - 6) ** 2) / 260);
      if (nb > 0.02) { const n = rausch(x / 38 - t * (W / 38), y / 9, Math.round(W / 38)); const k = nb * n * 22; r += k; g += k * 1.05; b += k * 1.2; }
      px[o] = r; px[o + 1] = g; px[o + 2] = b;
    }
  }
  // auf Farbsatz mit geordnetem Dithering
  const idx = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 3, d = BAYER[(y & 3) * 4 + (x & 3)];
    idx[y * W + x] = naechste(px[o] + d, px[o + 1] + d, px[o + 2] + d);
  }
  return idx;
}

// ---------- GIF ----------
function lzw(indices, minCode) {
  const out = []; let cur = 0, bits = 0;
  const schreib = (code, size) => { cur |= code << bits; bits += size; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; } };
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, next = eoi + 1, dict = new Map();
  schreib(clear, size);
  let w = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = w * 4096 + k;
    const c = dict.get(key);
    if (c !== undefined) { w = c; continue; }
    schreib(w, size);
    if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
    else { schreib(clear, size); dict = new Map(); size = minCode + 1; next = eoi + 1; }
    w = k;
  }
  schreib(w, size); schreib(eoi, size);
  if (bits > 0) out.push(cur & 255);
  return out;
}
function bloecke(bytes) { const o = []; for (let i = 0; i < bytes.length; i += 255) { const t = bytes.slice(i, i + 255); o.push(t.length, ...t); } o.push(0); return o; }

const bytes = [];
const u16 = (v) => [v & 255, v >> 8];
bytes.push(...Buffer.from('GIF89a'), ...u16(W), ...u16(H), 0xf6, 0, 0); // globale Tabelle, 128 Farben
for (const c of pal) bytes.push(...c);
bytes.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0); // Endlosschleife

let vorher = null;
for (let f = 0; f < N; f++) {
  const idx = bild(f / N);
  let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1, daten = idx;
  if (vorher) {
    x0 = W; y0 = H; x1 = -1; y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (idx[y * W + x] !== vorher[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    daten = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const p = (y + y0) * W + x + x0; daten[y * bw + x] = idx[p] === vorher[p] ? TRANSP : idx[p]; }
  }
  bytes.push(0x21, 0xf9, 4, vorher ? 0x05 : 0x04, ...u16(DELAY), TRANSP, 0); // Bild liegen lassen, Durchsicht an
  bytes.push(0x2c, ...u16(x0), ...u16(y0), ...u16(x1 - x0 + 1), ...u16(y1 - y0 + 1), 0);
  bytes.push(7, ...bloecke(lzw(daten, 7)));
  vorher = idx;
  process.stdout.write(`\rBild ${f + 1}/${N}`);
}
bytes.push(0x3b);
const ziel = path.resolve('web/public/post/nachtsee.gif');
fs.mkdirSync(path.dirname(ziel), { recursive: true });
fs.writeFileSync(ziel, Buffer.from(bytes));
console.log(`\n${ziel}: ${(bytes.length / 1024).toFixed(0)} KB`);
