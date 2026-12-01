// Dunkle Mail-Anzeige: passt zum dunklen Programm statt knallweißer Fläche.
// Kein Filter (der verfälscht Farben), sondern jede Farbe der Mail wird einzeln umgerechnet:
//  • helle Flächen (Weiß, Hellgrau, Pastell) → dunkle Fläche im selben Farbton
//  • dunkle Schrift → helle Schrift im selben Farbton
//  • kräftige oder dunkle Flächen (rote Kopfzeile, schwarzer Knopf) bleiben original – wie im Newsletter gedacht
//  • Fotos und Logos bleiben unverändert

export const DUNKEL_GRUND = '#141414';

/** Grund-CSS für jede Mail (Farben, die die Mail nicht selbst setzt). */
export function dunkelCss(): string {
  return `html,body{background:${DUNKEL_GRUND}!important;color:#e9e4dc;color-scheme:dark}a{color:#f2c14e}blockquote{border-left:3px solid #4a443d;margin-left:0;padding-left:12px;color:#b9b1a6}hr{border:0;border-top:1px solid #3a352f}`;
}

/** Hat die Mail eigene Farben gesetzt? (nur Info) */
export function hatEigeneFarben(html: string): boolean {
  return /bgcolor\s*=|background(-color)?\s*:|[^-]color\s*:|<font[^>]+color/i.test(html);
}

type RGB = [number, number, number];
const NAMEN: Record<string, string> = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', navy: '#000080', maroon: '#800000', purple: '#800080', teal: '#008080', gray: '#808080', grey: '#808080', orange: '#ffa500', yellow: '#ffff00', silver: '#c0c0c0', darkred: '#8b0000', darkblue: '#00008b', darkgreen: '#006400', whitesmoke: '#f5f5f5', lightgray: '#d3d3d3', lightgrey: '#d3d3d3', gainsboro: '#dcdcdc', ivory: '#fffff0', beige: '#f5f5dc' };

function lies(t: string): { rgb: RGB; a: number } | null {
  const v = NAMEN[t.toLowerCase()] ?? t;
  let m = /^#([0-9a-f]{3})$/i.exec(v);
  if (m) return { rgb: [...m[1]].map((c) => parseInt(c + c, 16)) as RGB, a: 1 };
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(v);
  if (m) return { rgb: [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  const r = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(v);
  if (r) return { rgb: [Number(r[1]), Number(r[2]), Number(r[3])], a: r[4] ? (r[4].endsWith('%') ? parseFloat(r[4]) / 100 : Number(r[4])) : 1 };
  return null;
}

function zuHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function ausHsl(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
const helligkeit = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Fläche: hell → dunkel (gleicher Farbton), kräftig/dunkel → bleibt. */
function flaeche(t: string): string {
  const f = lies(t); if (!f || f.a < 0.05) return t;
  const [h, s, l] = zuHsl(f.rgb);
  const hell = helligkeit(f.rgb);
  if (hell < 0.12 && s < 0.25) return '#2c2823'; // fast schwarze Fläche (Knopf, Balken) würde im dunklen Grund verschwinden
  if (hell < 0.45 || (s > 0.5 && hell < 0.62)) return t; // dunkel oder kräftig: Original lassen
  return ausHsl(h, Math.min(s, 0.35), 0.08 + (1 - l) * 0.45);
}
/** Schrift: dunkel → hell (gleicher Farbton), hell bleibt. */
function schrift(t: string): string {
  const f = lies(t); if (!f) return t;
  const [h, s, l] = zuHsl(f.rgb);
  if (helligkeit(f.rgb) >= 0.55) return t;
  return ausHsl(h, Math.min(s, 0.75), Math.max(0.72, 1 - l * 0.55));
}

const FARBE = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b[a-z]+\b/gi;
// url(…) bleibt unangetastet – sonst würden Farbnamen in Bild-Adressen ersetzt („/white/logo.png“)
const tausche = (wert: string, f: (t: string) => string) => wert.split(/(url\([^)]*(?:\)|$))/i)
  .map((teil, i) => (i % 2 ? teil : teil.replace(FARBE, (t) => (t.startsWith('#') || /^rgb/i.test(t) || NAMEN[t.toLowerCase()] ? f(t) : t)))).join('');

/** Rechnet alle Farben der Mail (style-Attribute, <style>-Blöcke, bgcolor/color-Attribute) auf dunkel um. */
/** Ist die Mail schon dunkel gestaltet (eigenes dunkles Farbschema oder dunkler Grund)? Dann nichts umfärben. */
export function schonDunkel(html: string): boolean {
  if (/<meta[^>]+(color-scheme|supported-color-schemes)[^>]+content=["']?\s*dark\b/i.test(html)) return true;
  // erster Hintergrund im <body> bzw. der äußersten Tabelle
  const koerper = html.slice(Math.max(0, html.search(/<body/i)));
  const m = /(?:bgcolor\s*=\s*["']?|background(?:-color)?\s*:\s*)(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)/i.exec(koerper.slice(0, 4000));
  const f = m ? lies(m[1]) : null;
  return !!f && f.a > 0.5 && helligkeit(f.rgb) < 0.2;
}

export function dunkelMarkieren(html: string): string {
  if (schonDunkel(html)) return html; // dunkel gestaltete Mails (z. B. eigene aus Tiry's Mails) bleiben genau wie gedacht
  // CSS-Angaben (in style="…" und in <style>-Blöcken)
  html = html.replace(/([;{"'\s])(background-color|background|color|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?)(\s*:\s*)([^;}"'<>]+)/gi,
    (_g, vor: string, eig: string, dp: string, wert: string) => `${vor}${eig}${dp}${tausche(wert, eig.toLowerCase() === 'color' ? schrift : flaeche)}`);
  // HTML-Attribute (alte Newsletter)
  html = html.replace(/(\s)(bgcolor|color|text|link|vlink|alink)(\s*=\s*)(["']?)([^"'\s>]+)\4/gi,
    (_g, vor: string, att: string, gl: string, q: string, wert: string) => `${vor}${att}${gl}${q}${(att.toLowerCase() === 'bgcolor' ? flaeche : schrift)(wert)}${q}`);
  return html;
}
