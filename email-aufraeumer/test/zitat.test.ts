import { describe, it, expect } from 'vitest';
import { trenneZitat, mitZitat, htmlZuText, zitatTeile } from '../src/core/zitat';
import * as oberflaeche from '../src/renderer/zitat';
import { vorlageHtml } from '../src/core/vorlage';
import { textFassung } from '../src/core/postfach';

const ZITAT = 'Am Montag, 30. November 2026 um 14:22 schrieb Sabine Müller <sabine@web.de>:\n> Hallo Kevin,\n>\n> passt Dienstag?\n>\n> > Am Sonntag schrieb Kevin:\n> > Ich melde mich.';
const TEXT = `Hallo Sabine,\n\nja, Dienstag passt.\n\n${ZITAT}`;

describe('Antworten: Zitat sauber unter Gruß und Signatur', () => {
  it('trennt eigenen Text und Zitat – PC/Handy-Oberfläche nutzt dieselbe Regel', () => {
    const t = trenneZitat(TEXT);
    expect(t.eigen).toBe('Hallo Sabine,\n\nja, Dienstag passt.');
    expect(t.zitat.startsWith('Am Montag')).toBe(true);
    expect(oberflaeche.trenneZitat(TEXT)).toEqual(t);
    expect(mitZitat(t.eigen, t.zitat)).toBe(TEXT);
    expect(trenneZitat('Nur Text ohne Zitat')).toEqual({ eigen: 'Nur Text ohne Zitat', zitat: '' });
  });

  it('gestaltete Mail: eigener Text → Gruß → KONTAKT/Signatur → erst dann die Ursprungsmail, ohne „>“-Zeichen', () => {
    const html = vorlageHtml({ betreff: 'Re: Termin', text: TEXT, vonName: 'Tiry', signatur: { name: 'Kevin Thirolf', mobil: '0171 123' } });
    const pos = (s: string) => html.indexOf(s);
    expect(pos('ja, Dienstag passt.')).toBeGreaterThan(0);
    expect(pos('Mit freundlichen Grüßen')).toBeGreaterThan(pos('ja, Dienstag passt.'));
    expect(pos('Gesendet mit Tiry')).toBeGreaterThan(pos('Mit freundlichen Grüßen'));
    expect(pos('schrieb Sabine Müller')).toBeGreaterThan(pos('Gesendet mit Tiry'));
    expect(pos('passt Dienstag?')).toBeGreaterThan(pos('schrieb Sabine Müller'));
    expect(html).not.toMatch(/&gt; ?passt Dienstag|&gt; Hallo Kevin/);
    expect(pos('Ich melde mich.')).toBeGreaterThan(pos('passt Dienstag?')); // älteres Zitat eingerückt, eigene Stufe
  });

  it('Text-Fassung: Gruß und Signatur vor dem Zitat', () => {
    const t = textFassung(TEXT, { name: 'Kevin Thirolf' });
    expect(t.indexOf('Mit freundlichen Grüßen')).toBeLessThan(t.indexOf('Am Montag'));
    expect(t.indexOf('-- \nKevin Thirolf')).toBeLessThan(t.indexOf('Am Montag'));
    expect(t.trim().endsWith('> > Ich melde mich.')).toBe(true);
  });

  it('kein doppelter Gruß, wenn Tiry selbst grüßt (Zitat zählt nicht mit)', () => {
    const html = vorlageHtml({ betreff: 'Re', text: `Danke dir!\n\nViele Grüße\nTiry\n\n${ZITAT}`, vonName: 'Tiry' });
    expect(html).not.toContain('Mit freundlichen Grüßen');
    const html2 = vorlageHtml({ betreff: 'Re', text: `Danke dir!\n\nAm Montag, 30. November 2026 um 14:22 schrieb X <x@y.de>:\n> Viele Grüße`, vonName: 'Tiry' });
    expect(html2).toContain('Mit freundlichen Grüßen');
  });

  it('Weiterleiten: Kopf mit Von/Datum/Betreff, Text darunter', () => {
    const w = '\n\n---------- Weitergeleitete Nachricht ----------\nVon: DHL <noreply@dhl.de>\nDatum: Montag, 30. November 2026 um 09:00\nBetreff: Paket\n\nIhr Paket kommt heute.';
    const z = zitatTeile(trenneZitat(`Schau mal\n${w}`).zitat);
    expect(z.weiter).toBe(true);
    expect(z.kopf).toHaveLength(4);
    expect(z.text).toBe('Ihr Paket kommt heute.');
  });

  it('HTML-Mails werden lesbarer Text (Absätze, Listen, Sonderzeichen) statt Zeichensalat', () => {
    const t = htmlZuText('<html><head><style>p{color:red}</style></head><body><p>Hallo&nbsp;Kevin,</p><div>deine Bestellung&#8203; ist <b>unterwegs</b>.<br>Lieferung: morgen</div><ul><li>Bissanzeiger</li><li>Größe&nbsp;M &amp; L</li></ul><table><tr><td>Preis</td><td>19,99&nbsp;&euro;</td></tr></table></body></html>');
    expect(t).toBe('Hallo Kevin,\n\ndeine Bestellung ist unterwegs.\nLieferung: morgen\n\n• Bissanzeiger\n• Größe M & L\n\nPreis 19,99 €');
  });
});
