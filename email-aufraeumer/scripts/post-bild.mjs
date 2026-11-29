// Erzeugt das bewegte Kopfbild der Mail-Vorlage „Nachtsee“ (animiertes GIF – das einzige Bewegtbild, das in Gmail,
// Apple Mail, Outlook und Handy-Apps gleichermaßen läuft). Ohne Bibliothek: Szene pixelweise gerechnet,
// mit festem Farbsatz + geordnetem Dithering (gewollte Körnung), eigener GIF/LZW-Kodierer, nur geänderte Bildteile je Bild.
//
// Szene: Nacht über einem stillen See. Am Horizont stehen fünf Lichtsäulen in Tirys Spektrum-Farben (wie das Programm-Logo –
// und wie Bissanzeiger am Wasser bei Nacht). Sie atmen langsam, ihr Spiegelbild zittert in den Wellen, Nebel zieht durch.
// Aufruf: node scripts/post-bild.mjs  → web/public/post/nachtsee.gif
import fs from 'node:fs';
import path from 'node:path';
import { SPEKTRUM, TINTE, pal, naechste, koern, hash, rausch, schreibeGif } from './gif-kern.mjs';

const W = 600, H = 300, N = 30, DELAY = 10; // 30 Bilder × 100 ms = 3 s, nahtlose Schleife
const HORIZONT = 168;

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
    const o = (y * W + x) * 3, d = koern(x, y, px[o], px[o + 1], px[o + 2]);
    idx[y * W + x] = naechste(px[o] + d, px[o + 1] + d, px[o + 2] + d);
  }
  return idx;
}

const ziel = path.resolve('web/public/post/nachtsee.gif');
fs.mkdirSync(path.dirname(ziel), { recursive: true });
const daten = schreibeGif({ W, H, N, DELAY, bild, toleranz: Number(process.env.TOL ?? 6) });
fs.writeFileSync(ziel, daten);
console.log(`\n${ziel}: ${(daten.length / 1024).toFixed(0)} KB`);
