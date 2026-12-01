// Zitat bei Antworten/Weiterleiten: eigener Text oben, Gruß + Signatur, darunter sauber abgesetzt die Ursprungsmail.
// Gleiche Regel im Schreibfenster: src/renderer/zitat.ts (Kopie ohne Abhängigkeiten – die Oberfläche kann src/core nicht laden).

/** Erste Zeile eines Zitats: „Am … schrieb …:“ (auch Gmail/Outlook-Englisch) oder der Kopf einer Weiterleitung. */
export const ZITAT_KOPF = /^(Am .+ schrieb .+:|On .+ wrote:|-{5,} ?Weitergeleitete Nachricht ?-{5,}|-{5,} ?Forwarded message ?-{5,})\s*$/m;

/**
 * Wo beginnt das Zitat? Ein Kopf zählt nur, wenn danach wirklich zitiert wird: bei „Am … schrieb …:“ folgt eine Zeile mit „>“,
 * bei einer Weiterleitung folgen Von:/Datum:-Zeilen. Eigener Text wie „Am Freitag schrieb mir Shimano:“ bleibt eigener Text.
 */
function zitatAnfang(t: string): number {
  const re = new RegExp(ZITAT_KOPF.source, 'gm');
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const naechste = t.slice(m.index + m[0].length).split('\n').find((z) => z.trim()) ?? '';
    const weiter = /Weitergeleitete Nachricht|Forwarded message/.test(m[0]);
    if (weiter ? /^\s*(Von|Datum|From|Date):/i.test(naechste) : /^\s*>/.test(naechste)) return m.index;
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  return -1;
}

/** Trennt den eigenen Text vom angehängten Zitat. zitat = '' wenn keins da ist. */
export function trenneZitat(text: string): { eigen: string; zitat: string } {
  const t = text.replace(/\r/g, '');
  const i = zitatAnfang(t);
  if (i < 0) return { eigen: t, zitat: '' };
  return { eigen: t.slice(0, i).replace(/\s+$/, ''), zitat: t.slice(i).replace(/\s+$/, '') };
}

/** Fügt eigenen Text und Zitat wieder zusammen (Format, das trenneZitat versteht). */
export function mitZitat(eigen: string, zitat: string): string {
  const e = eigen.replace(/\s+$/, '');
  return zitat ? `${e}\n\n${zitat}` : e;
}

/** HTML einer Mail → lesbarer Text (Absätze, Zeilen, Aufzählungen, Sonderzeichen). */
export function htmlZuText(html: string): string {
  const benannt: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', euro: '€', ndash: '–', mdash: '—', hellip: '…', bdquo: '„', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', reg: '®', middot: '·', bull: '•', zwnj: '', zwj: '', shy: '' };
  return html
    .replace(/<(head|style|script|title)[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|tr|h[1-6]|ul|ol|table|blockquote|section|article|header|footer)>/gi, '\n')
    .replace(/<(p|div|tr|h[1-6]|table|blockquote)[^>]*>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (g, e: string) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : g; }
      return benannt[e] ?? benannt[e.toLowerCase()] ?? g;
    })
    .replace(/[​‌‍⁠﻿͏­]/g, '')
    .replace(/[ \t ]+/g, ' ')
    .split('\n').map((z) => z.trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Text der Ursprungsmail aufräumen: keine Zeilen-Enden-Leerzeichen, höchstens eine Leerzeile am Stück. */
export function textAufraeumen(t: string): string {
  return t.replace(/\r/g, '').split('\n').map((z) => z.replace(/[ \t ]+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Zitat-Teile für die Darstellung: Kopfzeile(n) und der Text ohne „>“-Zeichen (eine Ebene). */
export function zitatTeile(zitat: string): { kopf: string[]; text: string; weiter: boolean } {
  const zeilen = zitat.replace(/\r/g, '').split('\n');
  const weiter = /Weitergeleitete Nachricht|Forwarded message/.test(zeilen[0] ?? '');
  const kopf = [zeilen.shift() ?? ''];
  // Weiterleitung: Von/Datum/Betreff/An gehören zum Kopf
  if (weiter) while (zeilen.length && /^(Von|Datum|Betreff|An|Cc|From|Date|Subject|To):/i.test(zeilen[0])) kopf.push(zeilen.shift()!);
  const text = zeilen.map((z) => (weiter ? z : z.replace(/^> ?/, ''))).join('\n');
  return { kopf: kopf.filter(Boolean), text: textAufraeumen(text), weiter };
}

const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** „Montag, 30. November 2026 um 14:22“ */
export function zitatDatum(ms: number): string {
  const d = new Date(ms), z = (n: number) => String(n).padStart(2, '0');
  return `${TAGE[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]} ${d.getFullYear()} um ${z(d.getHours())}:${z(d.getMinutes())}`;
}
