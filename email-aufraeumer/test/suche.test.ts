import { describe, it, expect } from 'vitest';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Postfach, entmaskiere } from '../src/core/postfach';

describe('Suche', () => {
  it('Abgleich-Entwürfe des Programms erscheinen nie (auch nicht in Suchtreffern); echte Entwürfe schon', async () => {
    const g = new SpeicherGmail();
    g.hinzufuegen({ id: 'sync', threadId: 'sync', labelIds: ['DRAFT'], snippet: 'Diesen Entwurf hält Tiry&#39;s Mails', internalDate: 3, headers: { from: 'ich@x.de', subject: "Tiry's Mails · Daten vom PC (bitte nicht löschen)" } }, false);
    g.hinzufuegen({ id: 'echt', threadId: 'echt', labelIds: ['DRAFT'], snippet: 'Velocenter Angebot', internalDate: 2, headers: { from: 'ich@x.de', subject: 'Angebot Velocenter' } }, false);
    g.hinzufuegen({ id: 'post', threadId: 'post', labelIds: ['TRASH'], snippet: 'Velocenter &amp; Co', internalDate: 1, headers: { from: 'a@velocenter.de', subject: 'Rechnung Velocenter' } }, false);
    const p = new Postfach(g, () => null, () => 'ich@x.de');
    // im Papierkorb gesucht → nur Treffer aus dem Papierkorb
    const r = await p.liste('TRASH', 'velocenter');
    expect(r.zeilen.map((z) => z.id)).toEqual(['post']);
    expect(r.zeilen[0].vorschau).toBe('Velocenter & Co');
    // in „Alle Mails“ gesucht → überall (auch Papierkorb), aber ohne Abgleich-Entwurf
    const alle = await p.liste('ALLE', 'velocenter');
    expect(alle.zeilen.map((z) => z.id).sort()).toEqual(['echt', 'post']);
  });
  it('Vorschau: HTML-Maskierung wird lesbar', () => { expect(entmaskiere('Tiry&#39;s &quot;Mails&quot; &lt;3 &#x263A;')).toBe('Tiry\'s "Mails" <3 ☺'); });
});
