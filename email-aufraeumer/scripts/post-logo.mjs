// Tiry-Logo für die Signatur: das Wort TIRY als Lichtröhren in Tirys Spektrum, die am selben nächtlichen Wasser stehen
// wie die Lichtsäulen im Kopfbild. Ein Lichtimpuls läuft durch die Buchstaben, ihr Spiegelbild zittert in den Wellen.
// Aufruf: node scripts/post-logo.mjs → web/public/post/tiry.gif (und tiry-still.png-ähnlicher erster Frame im GIF)
import fs from 'node:fs';
import path from 'node:path';
import { SPEKTRUM, TINTE, rausch, schreibeGif, rand, punkt } from './gif-kern.mjs';

const W = 600, H = 190, N = 30, DELAY = 10;
const LINKS = 32, OBEN = 40, HOCH = 78, HORIZONT = OBEN + HOCH + 8;
const S = HOCH / 74; // Buchstaben in einem 74er-Raster entworfen

// Buchstaben als Striche (Strecken) + der Bogen des R
const strecken = [
  [0, 0, 46, 0], [23, 0, 23, 74], // T
  [68, 0, 68, 74], // I
  [90, 0, 90, 74], [90, 0, 110, 0], [110, 40, 90, 40], [106, 40, 132, 74], // R
  [150, 0, 172, 38], [194, 0, 172, 38], [172, 38, 172, 74], // Y
].map(([a, b, c, d]) => [LINKS + a * S, OBEN + b * S, LINKS + c * S, OBEN + d * S]);
const bogen = { x: LINKS + 110 * S, y: OBEN + 20 * S, r: 20 * S };
const BREITE = 194 * S;

function abstand(px, py) {
  let d = Infinity;
  for (const [x1, y1, x2, y2] of strecken) {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
    const ex = px - (x1 + t * dx), ey = py - (y1 + t * dy);
    d = Math.min(d, Math.hypot(ex, ey));
  }
  if (px >= bogen.x) d = Math.min(d, Math.abs(Math.hypot(px - bogen.x, py - bogen.y) - bogen.r));
  else d = Math.min(d, Math.hypot(px - bogen.x, py - (bogen.y - bogen.r)), Math.hypot(px - bogen.x, py - (bogen.y + bogen.r)));
  return d;
}
function farbe(u) { // Spektrum über die Wortbreite
  const p = Math.max(0, Math.min(0.999, u)) * (SPEKTRUM.length - 1), i = Math.floor(p), f = p - i;
  return SPEKTRUM[i].map((v, k) => v + (SPEKTRUM[i + 1][k] - v) * f);
}

// Abstände einmal vorrechnen (Buchstaben bewegen sich nicht, nur Licht und Wasser)
const D = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) D[y * W + x] = x < LINKS + BREITE + 40 ? abstand(x, y) : 99;

function bild(t) {
  const a = t * Math.PI * 2;
  const puls = -0.35 + t * 1.7; // Lichtimpuls läuft von links nach rechts durch das Wort, nahtlos
  const idx = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const wasser = y >= HORIZONT;
    for (let x = 0; x < W; x++) {
      let r, g, b;
      if (!wasser) { const k = Math.pow(y / HORIZONT, 2.4); r = TINTE[0] + k * 12; g = TINTE[1] + k * 15; b = TINTE[2] + k * 21; }
      else { const k = 1 - (y - HORIZONT) / (H - HORIZONT); r = TINTE[0] + k * 7; g = TINTE[1] + k * 9; b = TINTE[2] + k * 13; }
      const dh = Math.abs(y - HORIZONT + 0.5);
      if (dh < 3) { const k = (1 - dh / 3) ** 2 * 22; r += k * 1.2; g += k; b += k * 0.8; }
      // Licht der Buchstaben (im Wasser gespiegelt und von Wellen versetzt)
      let sx = x, sy = y, staerke = 1;
      if (wasser) {
        const tiefe = y - HORIZONT;
        sx = x + Math.sin(tiefe * 0.6 - a * 2) * (1 + tiefe * 0.12) + rausch(x / 9, tiefe / 2, 1000) * 2 - 1;
        sy = HORIZONT - 8 - tiefe * 1.15;
        staerke = 0.55 * Math.max(0, Math.sin(tiefe * 0.85 - a * 3 + rausch(x / 7, tiefe / 2.2, 1000) * 3) * 0.6 + 0.5) * Math.exp(-tiefe / 40);
      }
      const ix = Math.round(sx), iy = Math.round(sy);
      if (ix >= 0 && ix < W && iy >= 0 && iy < HORIZONT) {
        const d = D[iy * W + ix];
        if (d < 30) {
          const u = (ix - LINKS) / BREITE;
          const hell = 0.78 + 0.22 * Math.sin(a + u * 2) + 0.9 * Math.exp(-((u - puls) ** 2) / 0.006);
          const kern = Math.exp(-(d * d) / 2.4) * hell * staerke;
          const schein = Math.exp(-(d * d) / 70) * 0.42 * hell * staerke;
          const f = farbe(u), v = kern + schein;
          r += f[0] * v * 1.1; g += f[1] * v * 1.1; b += f[2] * v * 1.1;
          if (kern > 0.8) { const w = (kern - 0.8) * 240; r += w; g += w; b += w; }
        }
      }
      // Nebel über dem Wasser
      const nb = Math.exp(-((y - HORIZONT - 4) ** 2) / 120);
      if (nb > 0.02) { const n = rausch(x / 38 - t * (W / 38), y / 9, Math.round(W / 38)); const k = nb * n * 18; r += k; g += k * 1.05; b += k * 1.2; }
      idx[y * W + x] = punkt(x, y, r, g, b, rand(x, y, W, H, { oben: 36, unten: 50, links: 20, rechts: 160 }));
    }
  }
  return idx;
}

const ziel = path.resolve('web/public/post/tiry.gif');
fs.mkdirSync(path.dirname(ziel), { recursive: true });
const daten = schreibeGif({ W, H, N, DELAY, bild, toleranz: Number(process.env.TOL ?? 6) });
fs.writeFileSync(ziel, daten);
console.log(`\n${ziel}: ${(daten.length / 1024).toFixed(0)} KB`);
