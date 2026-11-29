import { Buffer } from 'node:buffer';
// Gemeinsamer Baukasten für die bewegten Mail-Bilder (Kopfbild „Nachtsee“, Tiry-Logo):
// fester Farbsatz in Tirys Spektrum, geordnetes Dithering (gewollte Körnung), periodisches Rauschen, eigener GIF/LZW-Kodierer.
export const SPEKTRUM = [[95, 211, 138], [79, 195, 184], [246, 201, 69], [245, 154, 60], [236, 90, 63]];
export const TINTE = [9, 11, 15];
/** Fläche der Mail (#0b0e12) – an den Rändern läuft jedes Bild genau in diese Farbe aus, damit keine Kante zu sehen ist. */
export const GRUND = [11, 14, 18];
// ---------- Farbsatz (127 Farben + 1 durchsichtig) ----------
export const pal = [];
for (let i = 0; i < 22; i++) { const t = i / 21; pal.push([TINTE[0] + t * 40, TINTE[1] + t * 44, TINTE[2] + t * 54].map(Math.round)); } // Nacht-Blau-Rampe
for (const f of SPEKTRUM) for (let i = 1; i <= 21; i++) {
  const t = i / 21; // dunkel → Farbe → fast Weiß (heller Kern)
  const c = t < 0.75 ? f.map((v, k) => TINTE[k] + (v - TINTE[k]) * (t / 0.75)) : f.map((v) => v + (250 - v) * ((t - 0.75) / 0.25) * 0.85);
  pal.push(c.map(Math.round));
}
while (pal.length < 127) pal.push([235, 232, 226]);
pal[1] = [...GRUND]; // exakt die Mail-Fläche im Farbsatz
export const TRANSP = 127; pal.push([0, 0, 0]);

const cache = new Map();
export function naechste(r, g, b) {
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
  let i = cache.get(k); if (i !== undefined) return i;
  let best = 0, bd = Infinity;
  for (let j = 0; j < 127; j++) { const p = pal[j]; const d = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11; if (d < bd) { bd = d; best = j; } }
  cache.set(k, best); return best;
}

// ---------- Hilfen ----------
/** Körnung passend zur Helligkeit: im Dunkeln liegen die Farbstufen dicht (fein körnen), im Licht weit (kräftig körnen). */
export function koern(x, y, r, g, b) { const l = (r + g + b) / 3; return BAYER[(y & 3) * 4 + (x & 3)] * Math.min(1, Math.max(0.12, (l - 20) / 60)); }
/** Gewicht 0 (Rand = Mail-Fläche) … 1 (volles Bild), weich (smoothstep) je Seite. */
export function rand(x, y, W, H, { oben = 0, unten = 0, links = 0, rechts = 0 }) {
  const s = (v, w) => (w <= 0 ? 1 : v <= 0 ? 0 : v >= w ? 1 : (v / w) * (v / w) * (3 - 2 * v / w));
  return s(y, oben) * s(H - 1 - y, unten) * s(x, links) * s(W - 1 - x, rechts);
}
/** Bildpunkt mit Rand-Gewicht in den Farbsatz: am Rand exakt die Mail-Fläche, ohne Körnung. */
export function punkt(x, y, r, g, b, w) {
  r = GRUND[0] + (r - GRUND[0]) * w; g = GRUND[1] + (g - GRUND[1]) * w; b = GRUND[2] + (b - GRUND[2]) * w;
  if (w <= 0.001) return 1;
  const d = koern(x, y, r, g, b) * w;
  return naechste(r + d, g + d, b + d);
}
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 22);
export function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
// periodisches Wert-Rauschen (Periode px in x) – damit der Nebel nahtlos weiterzieht
export function rausch(x, y, px) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const s = (t) => t * t * (3 - 2 * t);
  const v = (a, b) => hash(((a % px) + px) % px, b);
  const o = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * s(fx);
  const u = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * s(fx);
  return o + (u - o) * s(fy);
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

/** bild(t) liefert Farbindizes (W×H) für t = 0..1; nur Änderungen je Bild werden gespeichert. */
export function schreibeGif({ W, H, N, DELAY, bild, toleranz = 0 }) {
// Farbabstände im Farbsatz: kaum sichtbare Wechsel (Körnung, Nebel-Flimmern) werden nicht neu gespeichert – spart viel Größe
const nah = new Uint8Array(128 * 128);
for (let i = 0; i < 127; i++) for (let j = 0; j < 127; j++) { const p = pal[i], q = pal[j]; nah[i * 128 + j] = ((p[0] - q[0]) ** 2 * 0.3 + (p[1] - q[1]) ** 2 * 0.59 + (p[2] - q[2]) ** 2 * 0.11) <= toleranz * toleranz ? 1 : 0; }
const bytes = [];
const u16 = (v) => [v & 255, v >> 8];
bytes.push(...Buffer.from('GIF89a'), ...u16(W), ...u16(H), 0xf6, 0, 0); // globale Tabelle, 128 Farben
for (const c of pal) bytes.push(...c);
bytes.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0); // Endlosschleife

let vorher = null; // was gerade angezeigt wird
for (let f = 0; f < N; f++) {
  const idx = bild(f / N);
  let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1, daten = idx;
  if (vorher) {
    x0 = W; y0 = H; x1 = -1; y1 = -1;
    for (let p = 0; p < W * H; p++) if (idx[p] !== vorher[p] && nah[idx[p] * 128 + vorher[p]]) idx[p] = vorher[p]; // unsichtbare Wechsel weglassen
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
return Buffer.from(bytes);
}
