// Zitat im Schreibfenster – gleiche Regel wie src/core/zitat.ts (Kopie: die Oberfläche lädt src/core nicht).
export const ZITAT_KOPF = /^(Am .+ schrieb .+:|On .+ wrote:|-{5,} ?Weitergeleitete Nachricht ?-{5,}|-{5,} ?Forwarded message ?-{5,})\s*$/m;

/** Ein Kopf zählt nur, wenn danach wirklich zitiert wird („>“-Zeile bzw. Von:/Datum: bei Weiterleitung) – wie src/core/zitat.ts. */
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

export function trenneZitat(text: string): { eigen: string; zitat: string } {
  const t = text.replace(/\r/g, '');
  const i = zitatAnfang(t);
  if (i < 0) return { eigen: t, zitat: '' };
  return { eigen: t.slice(0, i).replace(/\s+$/, ''), zitat: t.slice(i).replace(/\s+$/, '') };
}

export function mitZitat(eigen: string, zitat: string): string {
  const e = eigen.replace(/\s+$/, '');
  return zitat ? `${e}\n\n${zitat}` : e;
}

/** Vorschau des Zitats (HTML, escaped): Kopfzeile leise, Text mit Linie links, ältere Zitate eingerückt. */
export function zitatVorschau(zitat: string): string {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const zeilen = zitat.split('\n');
  const weiter = /Weitergeleitete Nachricht|Forwarded message/.test(zeilen[0] ?? '');
  const kopf = [zeilen.shift() ?? ''];
  if (weiter) while (zeilen.length && /^(Von|Datum|Betreff|An|Cc|From|Date|Subject|To):/i.test(zeilen[0])) kopf.push(zeilen.shift()!);
  const text = zeilen.map((z) => (weiter ? z : z.replace(/^> ?/, ''))).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const absatz = (a: string, tiefe: number): string => {
    const z = a.split('\n');
    if (tiefe < 3 && z.every((x) => x.startsWith('>'))) {
      const innen = z.map((x) => x.replace(/^> ?/, '')).join('\n');
      return `<blockquote class="zitat-alt">${innen.split(/\n{2,}/).filter((x) => x.trim()).map((x) => absatz(x, tiefe + 1)).join('')}</blockquote>`;
    }
    return `<p>${esc(a).replace(/\n/g, '<br>')}</p>`;
  };
  return `<p class="zitat-kopf">${kopf.filter(Boolean).map(esc).join('<br>')}</p>
    <div class="zitat-text">${text.split(/\n{2,}/).filter((a) => a.trim()).map((a) => absatz(a, 0)).join('') || '<p><i>(ohne Text)</i></p>'}</div>`;
}
