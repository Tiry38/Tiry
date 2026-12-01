// Ordner-Gedächtnis: lernt aus Tirys eigenen Handgriffen, welche Mails in welchen Ordner gehören.
//  • Jedes Verschieben in einen Ordner ist ein Beispiel (Absender-Adresse, Firma/Domain, Betreff-Wörter).
//  • Schickt dieselbe Adresse verschiedene Arten Mails in verschiedene Ordner, entscheidet der Betreff
//    (Naive Bayes über die Betreff-Wörter, mit Glättung) – z. B. Amazon-Rechnungen → „Rechnungen“, Angebote → „Shopping“.
//  • Zurückholen (aus dem Ordner in den Posteingang, oder „Zurückholen“ einer gelernten Aktion) ist ein Gegenbeispiel.
//  • Altes verblasst langsam (Halbwertszeit 150 Tage) – ändert Tiry seine Gewohnheit, folgt das Gedächtnis.
//  • Es handelt nur, wenn es sich sicher ist; sonst bleibt die Mail, wo sie ist.
// Reine Logik ohne Ein-/Ausgabe: gespeichert wird als JSON (Datenbank am PC bzw. im Handy).

export interface Beispiel { n: number; zuletzt: number; woerter: Record<string, number> }
export interface Eintrag { ordner: Record<string, Beispiel>; zurueck: number; zurueckZuletzt?: number }
export interface Gedaechtnis { v: 1; absender: Record<string, Eintrag>; domain: Record<string, Eintrag>; scan: number }
export interface MailMerkmale { absender: string; domain: string; betreff: string }
export interface Vorschlag { ordner: string; sicherheit: number; beispiele: number; ebene: 'absender' | 'firma'; grund: string }

export const SCHWELLE = 0.6;
const HALBWERT = 150 * 86400_000;
const STOPP = new Set(['der', 'die', 'das', 'und', 'oder', 'für', 'fuer', 'mit', 'von', 'vom', 'zum', 'zur', 'ihr', 'ihre', 'ihren', 'ihrer', 'ihnen', 'dein', 'deine',
  'deinen', 'sie', 'wir', 'ist', 'sind', 'auf', 'aus', 'bei', 'ein', 'eine', 'einen', 'nicht', 'noch', 'nur', 'jetzt', 'neu', 'neue', 'neuer', 'neues', 'the', 'your',
  'you', 'for', 'and', 'with', 'fwd', 'wg', 'aw', 'hallo', 'info', 'mail', 'news', 'heute', 'hier', 'alle', 'mehr']);

export function leer(): Gedaechtnis { return { v: 1, absender: {}, domain: {}, scan: 0 }; }

/** Betreff → bedeutungstragende Wörter (klein, ohne Zahlen/Füllwörter, ohne „Re:/AW:“). */
export function woerter(betreff: string): string[] {
  const t = betreff.toLowerCase().replace(/^((re|aw|wg|fw|fwd)\s*:\s*)+/g, '');
  return [...new Set(t.split(/[^a-zäöüß]+/).filter((w) => w.length >= 3 && !STOPP.has(w)))].slice(0, 12);
}

function gewicht(b: Beispiel, jetzt: number) { return b.n * Math.pow(0.5, Math.max(0, jetzt - b.zuletzt) / HALBWERT); }

function merke(e: Eintrag, ordner: string, w: string[], jetzt: number, menge = 1) {
  const b = (e.ordner[ordner] ??= { n: 0, zuletzt: 0, woerter: {} });
  b.n = Math.max(0, gewicht(b, jetzt) + menge); b.zuletzt = jetzt;
  for (const x of w) b.woerter[x] = (b.woerter[x] ?? 0) + menge;
  // nur die 80 häufigsten Wörter behalten (Speicher klein halten)
  const k = Object.entries(b.woerter);
  if (k.length > 80) b.woerter = Object.fromEntries(k.sort((x, y) => y[1] - x[1]).slice(0, 80));
  if (b.n <= 0.05) delete e.ordner[ordner];
}

/** Tiry hat Mails in einen Ordner gelegt (ordner) – oder aus einem Ordner zurückgeholt (ordner = null, aus = Ordnername). */
export function beobachte(g: Gedaechtnis, m: MailMerkmale, ordner: string | null, jetzt: number, opt: { aus?: string; firmaZaehlt?: boolean } = {}) {
  if (!m.absender) return;
  const w = woerter(m.betreff);
  const a = (g.absender[m.absender] ??= { ordner: {}, zurueck: 0 });
  const d = opt.firmaZaehlt !== false && m.domain ? (g.domain[m.domain] ??= { ordner: {}, zurueck: 0 }) : null;
  if (ordner) {
    merke(a, ordner, w, jetzt); if (d) merke(d, ordner, w, jetzt);
    a.zurueck = Math.max(0, a.zurueck - 0.5); // neues Beispiel wiegt eine frühere Korrektur teilweise auf
  } else if (opt.aus) {
    // Gegenbeispiel: dieser Ordner war falsch für so eine Mail
    if (a.ordner[opt.aus]) merke(a, opt.aus, w, jetzt, -1);
    if (d?.ordner[opt.aus]) merke(d, opt.aus, w, jetzt, -1);
    a.zurueck += 1; a.zurueckZuletzt = jetzt;
  }
  if (!Object.keys(a.ordner).length && !a.zurueck) delete g.absender[m.absender];
  if (d && !Object.keys(d.ordner).length) delete g.domain[m.domain];
}

/** Wahrscheinlichster Ordner einer Stufe (Absender oder Firma) – Naive Bayes über Betreff-Wörter. */
function bewerte(e: Eintrag, w: string[], jetzt: number): { ordner: string; p: number; summe: number } | null {
  const kandidaten = Object.entries(e.ordner).map(([o, b]) => ({ o, b, g: gewicht(b, jetzt) })).filter((x) => x.g > 0.05);
  if (!kandidaten.length) return null;
  const summe = kandidaten.reduce((s, x) => s + x.g, 0);
  if (kandidaten.length === 1) return { ordner: kandidaten[0].o, p: 1, summe };
  const vokabel = new Set(kandidaten.flatMap((x) => Object.keys(x.b.woerter))).size + 1;
  const log = kandidaten.map((x) => {
    const total = Object.values(x.b.woerter).reduce((s, n) => s + n, 0);
    let l = Math.log((x.g + 0.1) / (summe + 0.1 * kandidaten.length));
    for (const wort of w) l += Math.log(((x.b.woerter[wort] ?? 0) + 0.4) / (total + 0.4 * vokabel));
    return l;
  });
  const max = Math.max(...log), ex = log.map((l) => Math.exp(l - max)), z = ex.reduce((s, x) => s + x, 0);
  const i = ex.indexOf(Math.max(...ex));
  return { ordner: kandidaten[i].o, p: ex[i] / z, summe };
}

/** Wohin gehört diese Mail laut Gedächtnis? null = keine Meinung oder nicht sicher genug. */
export function vorschlag(g: Gedaechtnis, m: MailMerkmale, jetzt: number): Vorschlag | null {
  if (!m.absender) return null;
  const w = woerter(m.betreff);
  const a = g.absender[m.absender];
  const strafe = (e?: Eintrag) => (e ? 1 / (1 + e.zurueck * Math.pow(0.5, Math.max(0, jetzt - (e.zurueckZuletzt ?? jetzt)) / HALBWERT)) : 1);
  if (a) {
    const r = bewerte(a, w, jetzt);
    if (r) {
      const sicherheit = r.p * (r.summe / (r.summe + 0.5)) * strafe(a);
      const n = Math.round(r.summe);
      return sicherheit >= SCHWELLE ? { ordner: r.ordner, sicherheit, beispiele: n, ebene: 'absender',
        grund: `Gelernt: Du hast ${n === 1 ? 'eine Mail' : `${n} Mails`} von ${m.absender} nach „${r.ordner}“ gelegt${r.p < 0.99 ? ' – der Betreff passt am besten dorthin' : ''}.` } : null;
    }
  }
  // Firma: andere Adresse derselben Domain – erst ab mehreren Beispielen und etwas vorsichtiger
  const d = m.domain ? g.domain[m.domain] : undefined;
  if (d) {
    const r = bewerte(d, w, jetzt);
    if (r && r.summe >= 2) {
      const sicherheit = r.p * (r.summe / (r.summe + 1.5)) * 0.85 * strafe(a) * strafe(d);
      const n = Math.round(r.summe);
      return sicherheit >= SCHWELLE ? { ordner: r.ordner, sicherheit, beispiele: n, ebene: 'firma',
        grund: `Gelernt: ${n} Mails von ${m.domain} hast du nach „${r.ordner}“ gelegt – diese Adresse gehört zur selben Firma.` } : null;
    }
  }
  return null;
}

/** Übersicht für die Oberfläche: je Absender (oder Firma) der stärkste Ordner. */
export function uebersicht(g: Gedaechtnis, jetzt: number): Array<{ wer: string; art: 'absender' | 'firma'; ordner: string; beispiele: number; sicherheit: number; weitere: string[] }> {
  const zeile = (wer: string, art: 'absender' | 'firma', e: Eintrag) => {
    const os = Object.entries(e.ordner).map(([o, b]) => ({ o, g: gewicht(b, jetzt) })).filter((x) => x.g > 0.05).sort((x, y) => y.g - x.g);
    if (!os.length) return null;
    const summe = os.reduce((s, x) => s + x.g, 0);
    return { wer, art, ordner: os[0].o, beispiele: Math.round(summe), sicherheit: (os[0].g / summe) * (summe / (summe + (art === 'firma' ? 1.5 : 0.5))), weitere: os.slice(1).map((x) => x.o) };
  };
  return [...Object.entries(g.absender).map(([k, e]) => zeile(k, 'absender', e)), ...Object.entries(g.domain).filter(([, e]) => Object.values(e.ordner).reduce((s, b) => s + b.n, 0) >= 2).map(([k, e]) => zeile(k, 'firma', e))]
    .filter((x): x is NonNullable<typeof x> => !!x).sort((x, y) => y.beispiele - x.beispiele);
}

/** Tiry sagt „Vergessen“: Absender bzw. Firma komplett aus dem Gedächtnis nehmen. */
export function vergiss(g: Gedaechtnis, wer: string, art: 'absender' | 'firma') {
  if (art === 'absender') delete g.absender[wer]; else delete g.domain[wer];
}

/** Bestand aus Gmail übernehmen (Ordnerinhalt): ersetzt die Zählung aus früheren Scans, behält Korrekturen. */
export function ausBestand(g: Gedaechtnis, bestand: Array<{ m: MailMerkmale; ordner: string; zeit: number }>, jetzt: number) {
  const neu = leer();
  for (const b of bestand) beobachte(neu, b.m, b.ordner, b.zeit);
  // Korrekturen (Zurückholen) und Beispiele jünger als der letzte Scan bleiben erhalten
  for (const [k, e] of Object.entries(g.absender)) {
    const n = (neu.absender[k] ??= { ordner: {}, zurueck: 0 });
    n.zurueck = e.zurueck; n.zurueckZuletzt = e.zurueckZuletzt;
    for (const [o, b] of Object.entries(e.ordner)) if (b.zuletzt > g.scan && !n.ordner[o]) n.ordner[o] = b;
  }
  for (const [k, e] of Object.entries(g.domain)) for (const [o, b] of Object.entries(e.ordner)) if (b.zuletzt > g.scan) { const n = (neu.domain[k] ??= { ordner: {}, zurueck: 0 }); if (!n.ordner[o]) n.ordner[o] = b; }
  neu.scan = jetzt;
  return neu;
}
