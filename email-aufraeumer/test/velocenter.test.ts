import { describe, it, expect } from 'vitest';
import { velocenterArt, gleicheAusgabe } from '../src/core/velocenter';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';
import type { Mail } from '../src/core/types';

const VC = 'velocenter@t-online.de';
describe('Velocenter-Sortierung (echte Betreffs/Dateinamen aus Tirys Postfach)', () => {
  it.each([
    ['Lohnabrechnung Juni 26', [], 'abrechnung'], ['Lohnnachweise', ['Sep 26.pdf', 'Okt 26.pdf'], 'abrechnung'], ['Jan 26', [], 'abrechnung'],
    ['nov+Dez 24', [], 'abrechnung'], ['Juli Aug 24', [], 'abrechnung'], ['Lohnsteuerbescheinigung 24+25', [], 'abrechnung'],
    ['', ['Lohnabrechnung 09-25 Kevin.pdf'], 'abrechnung'], ['', ['Jun 25.pdf'], 'abrechnung'], ['Abrechnung Aug 25', [], 'abrechnung'],
    ['Neues Dokument.pdf (ABBYY PDF Transformer+?)', ['Neues Dokument.pdf'], 'zeit'], ['AZ', [], 'zeit'], ['std', [], 'zeit'],
    ['Arbeitszeit-Kontoauszug', [], 'zeit'], ['', ['Arbeitszeit-August2020.pdf'], 'zeit'],
    ['WG: Hier kommen Aufzeichnung + Präsentation', [], 'sonst'], ['WG: AW: Bestellnummer SH-111697 vom 23.11.2026', [], 'sonst'],
  ])('%s %j → %s', (betreff, dateien, art) => expect(velocenterArt(VC, betreff as string, dateien as string[])).toBe(art));
  it('Newsletter und fremde Absender', () => {
    expect(velocenterArt('velocenter-test@rapidmail.de', 'Newsletter Dezember 2026', [])).toBe('newsletter');
    expect(velocenterArt('info@velo-center.de', 'Newsletter Dezember 2026', [])).toBe('newsletter');
    expect(velocenterArt('info@amazon.de', 'Lohnabrechnung', [])).toBeNull();
    expect(gleicheAusgabe('Newsletter Juli 2026', ' newsletter  juli 2026')).toBe(true);
    expect(gleicheAusgabe('Newsletter Juli 2026', 'Newsletter August 2026')).toBe(false);
  });
});

describe('Velocenter im Programm', () => {
  const jetzt = Date.UTC(2026, 11, 2, 9);
  const mail = (id: string, von: string, betreff: string, zeit: number): Mail => ({ id, threadId: id, labelIds: ['INBOX', 'UNREAD'], snippet: '', internalDate: zeit,
    headers: { from: von, subject: betreff, 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } });
  it('Abrechnung, Zeiten und Sonstiges landen in ihren Ordnern; ein neuer Newsletter ersetzt die ältere Fassung', async () => {
    let uhr = jetzt;
    const gmail = new SpeicherGmail(); const db = new Speicher(':memory:');
    const dienst = new Aufraeumer({ gmail, db, jetzt: () => uhr });
    await dienst.starten(); dienst.stoppen(); expect((await dienst.scharfSchalten()).ok).toBe(true);
    const lbl = async (n: string) => (await gmail.labels()).find((l) => l.name === n)?.id;

    gmail.hinzufuegen(mail('lohn', 'Velocenter Stefan Hessert <velocenter@t-online.de>', 'Lohnabrechnung Dez 26', uhr));
    gmail.hinzufuegen(mail('zeit', 'VELOCENTER <velocenter@t-online.de>', 'Neues Dokument.pdf (ABBYY PDF Transformer+?)', uhr));
    gmail.hinzufuegen(mail('info', 'Velocenter Stefan Hessert <velocenter@t-online.de>', 'WG: Webinar morgen', uhr));
    gmail.hinzufuegen(mail('nl1', 'Velocenter Hessert <velocenter-test@rapidmail.de>', 'Newsletter Januar 2027', uhr));
    await dienst.tick();
    expect(gmail.get('lohn').labelIds).toEqual(expect.arrayContaining([await lbl('Velocenter Abrechnungen')]));
    expect(gmail.get('zeit').labelIds).toContain(await lbl('Velocenter Zeiten'));
    expect(gmail.get('info').labelIds).toContain(await lbl('Velocenter'));
    expect(gmail.get('nl1').labelIds).toContain(await lbl('Velocenter'));
    for (const id of ['lohn', 'zeit', 'info', 'nl1']) expect(gmail.get(id).labelIds).not.toContain('INBOX');

    uhr += 600_000;
    gmail.hinzufuegen(mail('nl2', 'Velocenter Hessert <velocenter-test@rapidmail.de>', 'Newsletter Januar 2027', uhr));
    gmail.hinzufuegen(mail('nlx', 'Velocenter Hessert <velocenter-test@rapidmail.de>', 'Newsletter Februar 2027', uhr));
    await dienst.tick();
    expect(gmail.get('nl1').labelIds).toContain('TRASH');        // ältere Fassung weg
    expect(gmail.get('nl2').labelIds).not.toContain('TRASH');     // neueste bleibt
    expect(gmail.get('nlx').labelIds).not.toContain('TRASH');     // andere Ausgabe bleibt
    expect(gmail.get('info').labelIds).not.toContain('TRASH');
    expect(db.protokoll().find((x) => x.mailId === 'nl2')!.begruendung).toMatch(/1 ältere Fassung/);
  });
});
