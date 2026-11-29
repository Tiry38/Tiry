import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Oberflaeche, OBERFLAECHE_URL } from '../src/main/oberflaeche';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
function paket(stand: number, dateien: Record<string, string>, api = ['zustand']) {
  const m = { stand, kennung: sha(JSON.stringify(dateien)).slice(0, 16), api, dateien: Object.fromEntries(Object.entries(dateien).map(([p, t]) => [p, { sha256: sha(t), groesse: Buffer.byteLength(t) }])) };
  return { m, dateien };
}
function aufbau(eingebautStand = 100) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-'));
  const ein = path.join(tmp, 'renderer'); fs.mkdirSync(ein);
  const e = paket(eingebautStand, { 'index.html': '<p>alt</p>', 'app.js': 'alt' });
  for (const [p, t] of Object.entries(e.dateien)) fs.writeFileSync(path.join(ein, p), t);
  fs.writeFileSync(path.join(ein, 'oberflaeche.json'), JSON.stringify(e.m));
  let netz: { m: any; dateien: Record<string, string> } = e;
  const geholt: string[] = [];
  const holen = async (url: string) => {
    geholt.push(url);
    const rel = url.slice(OBERFLAECHE_URL.length).split('?')[0];
    if (rel === 'oberflaeche.json') return new TextEncoder().encode(JSON.stringify(netz.m));
    if (!(rel in netz.dateien)) throw new Error('404');
    return new TextEncoder().encode(netz.dateien[rel]);
  };
  const o = new Oberflaeche(tmp, ein, new Set(['zustand', 'senden']), () => {}, holen);
  return { tmp, o, setzeNetz: (n: typeof netz) => { netz = n; }, geholt };
}

describe('Oberfläche aus dem Netz (wie SparRadar)', () => {
  it('lädt eine neuere, geprüfte Oberfläche und zeigt sie danach an', async () => {
    const t = aufbau();
    expect(t.o.waehle().stand.quelle).toBe('eingebaut');
    t.setzeNetz(paket(200, { 'index.html': '<p>neu</p>', 'app.js': 'alt', 'post/bild.jpg': 'x' }));
    expect(await t.o.suchen(t.o.waehle().stand)).toBe(true);
    const w = t.o.waehle();
    expect(w.stand.quelle).toBe('netz');
    expect(fs.readFileSync(w.datei, 'utf8')).toBe('<p>neu</p>');
    expect(t.geholt.some((u) => u.includes('app.js'))).toBe(false); // unveränderte Datei nicht neu geladen
  });

  it('verwirft falsche Prüfsumme, fremde Pfade und Oberflächen, die ein neueres Programm brauchen', async () => {
    const t = aufbau();
    const kaputt = paket(200, { 'index.html': '<p>neu</p>' }); kaputt.dateien['index.html'] = '<p>manipuliert</p>';
    t.setzeNetz(kaputt); expect(await t.o.suchen(t.o.waehle().stand)).toBe(false);
    t.setzeNetz(paket(201, { 'index.html': 'x', '../boese.js': 'y' })); expect(await t.o.suchen(t.o.waehle().stand)).toBe(false);
    t.setzeNetz(paket(202, { 'index.html': 'x', 'prog.exe': 'y' })); expect(await t.o.suchen(t.o.waehle().stand)).toBe(false);
    t.setzeNetz(paket(203, { 'index.html': 'x' }, ['zustand', 'gibtEsNochNicht'])); expect(await t.o.suchen(t.o.waehle().stand)).toBe(false);
    expect(t.o.waehle().stand.quelle).toBe('eingebaut');
    const ordner = path.join(t.tmp, 'oberflaeche');
    expect(fs.existsSync(ordner) ? fs.readdirSync(ordner).filter((n) => n.startsWith('neu-')) : []).toHaveLength(0);
  });

  it('älteres Netz-Paket und beschädigte lokale Kopie → eingebaute Oberfläche', async () => {
    const t = aufbau();
    t.setzeNetz(paket(50, { 'index.html': 'alt-netz' })); expect(await t.o.suchen(t.o.waehle().stand)).toBe(false);
    t.setzeNetz(paket(300, { 'index.html': 'neu' })); expect(await t.o.suchen(t.o.waehle().stand)).toBe(true);
    fs.writeFileSync(path.join(t.tmp, 'oberflaeche', 'aktiv', 'index.html'), 'verändert');
    expect(t.o.waehle().stand.quelle).toBe('eingebaut');
  });

  it('nach einem Programm-Update mit neuerer eingebauter Oberfläche gewinnt die eingebaute', async () => {
    const t = aufbau();
    t.setzeNetz(paket(200, { 'index.html': 'netz' })); await t.o.suchen(t.o.waehle().stand);
    const ein = path.join(t.tmp, 'renderer');
    const neu = paket(500, { 'index.html': 'programm-neu' });
    fs.writeFileSync(path.join(ein, 'index.html'), 'programm-neu'); fs.writeFileSync(path.join(ein, 'oberflaeche.json'), JSON.stringify(neu.m));
    expect(t.o.waehle().stand).toMatchObject({ quelle: 'eingebaut', stand: 500 });
  });
});
