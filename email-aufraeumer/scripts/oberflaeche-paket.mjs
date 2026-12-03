// Packt die fertig gebaute Oberfläche (build/renderer) als Paket für die Selbst-Aktualisierung wie bei SparRadar:
// Das Programm lädt dieses Paket von GitHub Pages (tiry38.github.io/downloads/mails-pc/), prüft jede Datei und zeigt es an.
// - build/renderer/oberflaeche.json  → Stand der eingebauten Oberfläche
// - dist-oberflaeche/                 → Paket zum Hochladen (gleiche Dateien + oberflaeche.json)
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, statSync } from 'node:fs';
import path from 'node:path';

const QUELLE = 'build/renderer';
const ZIEL = 'dist-oberflaeche';

function alleDateien(dir, basis = '') {
  const out = [];
  for (const n of readdirSync(dir)) {
    const voll = path.join(dir, n), rel = basis ? `${basis}/${n}` : n;
    if (statSync(voll).isDirectory()) out.push(...alleDateien(voll, rel));
    else if (rel !== 'oberflaeche.json') out.push(rel);
  }
  return out.sort();
}

let stand = 0;
try { stand = Number(execSync('git log -1 --format=%ct', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()) * 1000; } catch { /* ohne git: 0 */ }

const dateien = {};
let api = new Set();
for (const rel of alleDateien(QUELLE)) {
  const daten = readFileSync(path.join(QUELLE, rel));
  dateien[rel] = { sha256: createHash('sha256').update(daten).digest('hex'), groesse: daten.length };
  // welche Programm-Funktionen die Oberfläche braucht – ein älteres Programm ohne sie bekommt das Paket nicht
  if (rel.endsWith('.js')) for (const m of daten.toString('utf8').matchAll(/rufe\(\s*['"]([A-Za-z0-9_]+)['"]/g)) api.add(m[1]);
}
const kennung = createHash('sha256').update(JSON.stringify(dateien)).digest('hex').slice(0, 16);
const manifest = { stand, kennung, api: [...api].sort(), dateien };
writeFileSync(path.join(QUELLE, 'oberflaeche.json'), JSON.stringify(manifest));
rmSync(ZIEL, { recursive: true, force: true }); mkdirSync(ZIEL, { recursive: true });
cpSync(QUELLE, ZIEL, { recursive: true });
console.log(`Oberfläche: ${Object.keys(dateien).length} Dateien, Kennung ${kennung}, Stand ${stand ? new Date(stand).toISOString() : '–'}, ${api.size} Programm-Funktionen`);
