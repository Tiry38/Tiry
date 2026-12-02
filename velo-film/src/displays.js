'use strict';
// Echte Bosch-Displays für die Display-Karte im Film. VDV zeigt das gewählte Display nicht im Rendering.
// Produktfotos (freigestellt) werden zur Laufzeit von bosch-ebike.com geladen und lokal zwischengespeichert –
// sie liegen nicht im Repo. Klappt der Abruf nicht, zeigt der Film die schematische Karte.
const fs = require('fs'); const path = require('path'); const https = require('https');
const PNGmod = () => require('pngjs').PNG; // erst bei Bedarf (Bau-Liste läuft ohne node_modules)

const B = 'https://www.bosch-ebike.com/fileadmin/_processed_/';
const DISPLAYS = [
  [/Kiox\s*500/i, 'kiox500', B + 'd/3/csm_Bosch-eBike-Kiox500-Tourplus-BES3-MY2024-EN_1920x1440_Table-Dynamic_ef5e2cd6ab.png'],
  [/Kiox\s*400/i, 'kiox400c', B + '4/a/csm_EN-Bosch-eBike-Kiox400C-eMTB-BES3-MY2026_1920x1440_Table-Dynamic_8d35a43ecd.png'],
  [/Kiox\s*300/i, 'kiox300', B + '6/e/csm_EN-Bosch-eBike-Kiox300-eMTB-Statusbar-Battery-BES3-MY2022_1920x1440_Table-Dynamic_e45754ae7c.png'],
  [/Purion\s*400/i, 'purion400', B + '8/c/csm_Bosch-eBike-Purion400-eMTB-BES3-MY2025_1920x1440_Table-Dynamic_89f467023b.png'],
  [/Purion\s*200/i, 'purion200', B + 'd/2/csm_Bosch-eBike-Purion200-Tourplus-BES3-MY2024_1920x1440_Table-Dynamic_5c71bb1fcc.png'],
  [/Intuvia\s*200/i, 'intuvia200', B + 'f/1/csm_EN-Bosch-eBike-Intuvia200-Tour_-Distance-BES3-MY2027_1920x1440_Table-Dynamic_104ba8780e.png'],
  [/Intuvia/i, 'intuvia100', B + '3/e/csm_EN-Bosch-eBike-Intuvia100-Tour-Distance-BES3-MY2023_1920x1440_Table-Dynamic_c0dbed804b.png'],
  [/Smartphone\s*Grip/i, 'smartphonegrip', B + '9/9/csm_EN-Bosch-eBike-SmartphoneGrip-Smartphone-Ride-Tour-FFM-BES3-MY2026-p1_1920x1440_Table-Dynamic_3374bdd1eb.png'],
  [/Mini\s*Remote/i, 'miniremote', B + '3/a/csm_Bosch-eBike-MiniRemote-MY2023_1920x1440_Table-Dynamic_7b994954bf.png'],
  [/System\s*Controller/i, 'systemcontroller', B + 'd/c/csm_Bosch-eBike-SystemController-BES3-MY2023_1920x1440_Table-Dynamic_b4c08ce038.png'],
  [/Nyon/i, 'nyon', B + 'a/b/csm_Bosch-eBike-Nyon-Navi-MY2021-p1-without-remote-DE_1920x1440_Stage-Product_bcdea84cd3.webp'],
  [/LED\s*Remote/i, 'ledremote', B + 'e/1/csm_Bosch-eBike-LEDRemote-BES3-MY2022_1920x1440_Table-Dynamic_2d56a41677.png']
];
const finde = name => { const d = DISPLAYS.find(([r]) => r.test(name || '')); return d ? { id: d[1], url: d[2] } : null; };

function laden(url, n = 0) {
  return new Promise((res, rej) => {
    const q = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Accept: 'image/png,image/*' }, timeout: 15000 }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && n < 3) { r.resume(); return res(laden(new URL(r.headers.location, url).href, n + 1)); }
      if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode)); }
      const t = []; r.on('data', d => t.push(d)); r.on('end', () => res(Buffer.concat(t)));
    });
    q.on('timeout', () => q.destroy(new Error('Zeitüberschreitung'))); q.on('error', rej);
  });
}

// Auf das Gerät zuschneiden (ohne die zarte Spiegelung darunter), mit etwas Rand
function zuschneiden(buf) {
  const PNG = PNGmod(), im = PNG.sync.read(buf), { width: w, height: h, data } = im;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 200) n++; if (n < 3) continue;
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) throw new Error('kein Gerät im Bild');
  const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(w - 1, x1 + p); y1 = Math.min(h - 1, y1 + p);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, o = new PNG({ width: cw, height: ch });
  for (let y = 0; y < ch; y++) data.copy(o.data, y * cw * 4, ((y + y0) * w + x0) * 4, ((y + y0) * w + x1 + 1) * 4);
  return PNG.sync.write(o);
}

// Fotos liegen im Installer (modelle/displays/<id>.png, beim Bau auf Tirys Runner geladen); sonst Abruf zur Laufzeit
// Liefert das freigestellte, KI-geschärfte Display-Foto (PNG) oder null
async function displayFoto(name, { cacheDir, schaerfe, modellDir, quelle }) {
  const d = finde(name); if (!d) return null;
  fs.mkdirSync(cacheDir, { recursive: true });
  const fertig = path.join(cacheDir, d.id + '-zuschnitt.png'); if (fs.existsSync(fertig)) return { id: d.id, png: fs.readFileSync(fertig) };
  const roh = path.join(cacheDir, d.id + '.png'), mit = modellDir ? path.join(modellDir, 'displays', d.id + '.png') : '';
  let buf = mit && fs.existsSync(mit) ? fs.readFileSync(mit) : fs.existsSync(roh) ? fs.readFileSync(roh) : await (quelle || laden)(d.url);
  if (buf.slice(1, 4).toString() !== 'PNG') throw new Error('keine PNG-Datei');
  fs.writeFileSync(roh, buf);
  let png = zuschneiden(buf);
  // Keine KI-Schärfung: sie verfälscht die kleine Schrift (Bosch-Logo) – Foto bleibt originalgetreu
  fs.writeFileSync(fertig, png); return { id: d.id, png };
}

// Für den Bau: Liste aller Fotos (id, url)
if (require.main === module) for (const [, id, url] of DISPLAYS) console.log(id + ' ' + url);

module.exports = { displayFoto, finde, zuschneiden, DISPLAYS };
