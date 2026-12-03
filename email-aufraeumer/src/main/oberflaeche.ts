// Oberfläche aus dem Netz – wie bei SparRadar: Neuerungen an der Oberfläche kommen ohne Installer und ohne Download
// des ganzen Programms. Das Programm holt das Paket von GitHub Pages, prüft jede Datei (SHA-256 aus dem Paket-Verzeichnis,
// nur erlaubte Pfade/Endungen, nur genau diese Adresse über https) und legt es lokal ab. Angezeigt wird immer eine
// lokale Kopie (file://) – also auch ohne Internet. Bei jedem Fehler bleibt die eingebaute Oberfläche.
// Vertrauen: dasselbe GitHub-Konto, aus dem auch das Programm-Update kommt – kein zusätzliches Einfallstor.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const OBERFLAECHE_URL = 'https://tiry38.github.io/downloads/mails-pc/';
const ENDUNGEN = /\.(html|js|css|woff2|ttf|jpg|png|svg|txt|json)$/;
const PFAD = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+)*\.[a-z0-9]+$/;
const MAX_DATEI = 15 * 1024 * 1024;

export interface Manifest { stand: number; kennung: string; api: string[]; dateien: Record<string, { sha256: string; groesse: number }> }
export interface OberflaecheStand { quelle: 'netz' | 'eingebaut'; stand: number; kennung: string }

type Holen = (url: string) => Promise<Uint8Array>;

function sha(d: Uint8Array) { return createHash('sha256').update(d).digest('hex'); }

export function manifestOk(m: any, apiDa: Set<string>): string | null {
  if (!m || typeof m.stand !== 'number' || typeof m.kennung !== 'string' || !Array.isArray(m.api) || typeof m.dateien !== 'object') return 'Verzeichnis unvollständig';
  if (!m.dateien['index.html']) return 'index.html fehlt';
  for (const [p, d] of Object.entries<any>(m.dateien)) {
    if (!PFAD.test(p) || p.includes('..') || !ENDUNGEN.test(p)) return `unerlaubter Pfad ${p}`;
    if (!/^[0-9a-f]{64}$/.test(d?.sha256 ?? '') || typeof d.groesse !== 'number' || d.groesse > MAX_DATEI) return `ungültige Angaben zu ${p}`;
  }
  const fehlt = m.api.filter((n: string) => !apiDa.has(n));
  if (fehlt.length) return `braucht neueres Programm (${fehlt.slice(0, 3).join(', ')})`;
  return null;
}

export class Oberflaeche {
  private ordner: string;
  constructor(private datenOrdner: string, private eingebaut: string, private apiDa: Set<string>, private log: (t: string) => void, private holen: Holen) {
    this.ordner = path.join(datenOrdner, 'oberflaeche');
  }

  private lies(dir: string): Manifest | null {
    try { return JSON.parse(fs.readFileSync(path.join(dir, 'oberflaeche.json'), 'utf8')); } catch { return null; }
  }

  /** Vollständig und unverändert? (jede Datei nachgerechnet) */
  private heil(dir: string, m: Manifest): boolean {
    try { return Object.entries(m.dateien).every(([p, d]) => sha(fs.readFileSync(path.join(dir, p))) === d.sha256); } catch { return false; }
  }

  /** Welche Oberfläche gezeigt wird: die heruntergeladene, wenn sie neuer als die eingebaute, heil und passend ist. */
  waehle(): { datei: string; stand: OberflaecheStand } {
    const ein = this.lies(this.eingebaut);
    const einStand: OberflaecheStand = { quelle: 'eingebaut', stand: ein?.stand ?? 0, kennung: ein?.kennung ?? '' };
    const aktiv = path.join(this.ordner, 'aktiv');
    const m = this.lies(aktiv);
    if (m && m.stand > einStand.stand && !manifestOk(m, this.apiDa) && this.heil(aktiv, m)) {
      return { datei: path.join(aktiv, 'index.html'), stand: { quelle: 'netz', stand: m.stand, kennung: m.kennung } };
    }
    return { datei: path.join(this.eingebaut, 'index.html'), stand: einStand };
  }

  /** Nach neuer Oberfläche schauen. true = neue Oberfläche liegt bereit (Fenster neu laden). */
  async suchen(jetzt: OberflaecheStand): Promise<boolean> {
    let m: Manifest;
    try { m = JSON.parse(new TextDecoder().decode(await this.holen(`${OBERFLAECHE_URL}oberflaeche.json?t=${Date.now()}`))); }
    catch (e) { this.log(`Oberfläche: Verzeichnis nicht erreichbar (${(e as Error).message})`); return false; }
    if (!m || m.kennung === jetzt.kennung || !(m.stand > jetzt.stand)) return false;
    const fehler = manifestOk(m, this.apiDa);
    if (fehler) { this.log(`Oberfläche ${m.kennung}: nicht übernommen – ${fehler}`); return false; }
    const neu = path.join(this.ordner, `neu-${Date.now()}`);
    try {
      for (const [p, d] of Object.entries(m.dateien)) {
        // gleiche Datei schon lokal (eingebaut oder vorige Fassung)? Dann nicht neu laden
        let daten: Uint8Array | null = null;
        for (const quelle of [path.join(this.ordner, 'aktiv'), this.eingebaut]) {
          try { const x = fs.readFileSync(path.join(quelle, p)); if (sha(x) === d.sha256) { daten = x; break; } } catch { /* nicht da */ }
        }
        if (!daten) daten = await this.holen(`${OBERFLAECHE_URL}${p.split('/').map(encodeURIComponent).join('/')}?k=${m.kennung}`);
        if (daten.length !== d.groesse || sha(daten) !== d.sha256) throw new Error(`Prüfsumme falsch: ${p}`);
        fs.mkdirSync(path.dirname(path.join(neu, p)), { recursive: true });
        fs.writeFileSync(path.join(neu, p), daten);
      }
      fs.writeFileSync(path.join(neu, 'oberflaeche.json'), JSON.stringify(m));
      // erst wenn alles da und geprüft ist: austauschen
      const aktiv = path.join(this.ordner, 'aktiv'), alt = path.join(this.ordner, `alt-${Date.now()}`);
      if (fs.existsSync(aktiv)) fs.renameSync(aktiv, alt);
      fs.renameSync(neu, aktiv);
      fs.rmSync(alt, { recursive: true, force: true });
      this.log(`Oberfläche ${m.kennung} geladen und geprüft (${Object.keys(m.dateien).length} Dateien).`);
      return true;
    } catch (e) {
      fs.rmSync(neu, { recursive: true, force: true });
      this.log(`Oberfläche ${m.kennung}: verworfen – ${(e as Error).message}`);
      return false;
    }
  }
}
