import { describe, it, expect } from 'vitest';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Postfach } from '../src/core/postfach';

describe('Spam leeren', () => {
  it('legt alles aus dem Spam in den Papierkorb, lässt Mails mit Stern liegen und holt per Rückgängig alles zurück', async () => {
    const g = new SpeicherGmail();
    for (let i = 0; i < 23; i++) g.hinzufuegen({ id: `s${i}`, threadId: `s${i}`, labelIds: ['SPAM', 'UNREAD'], snippet: '', internalDate: i, headers: { from: 'casino@spam.top', subject: `Bonus ${i}` } }, false);
    g.hinzufuegen({ id: 'stern', threadId: 'stern', labelIds: ['SPAM', 'STARRED'], snippet: '', internalDate: 99, headers: { from: 'x@y.de', subject: 'wichtig?' } }, false);
    g.hinzufuegen({ id: 'post', threadId: 'post', labelIds: ['INBOX'], snippet: '', internalDate: 99, headers: { from: 'a@b.de', subject: 'normal' } }, false);
    const p = new Postfach(g, () => null, () => 'ich@x.de');
    const fort: number[] = [];
    expect(await p.spamLeeren((n) => fort.push(n))).toBe(23);
    for (let i = 0; i < 23; i++) expect(g.get(`s${i}`).labelIds).toContain('TRASH');
    expect(g.get('stern').labelIds).not.toContain('TRASH');
    expect(g.get('post').labelIds).toEqual(['INBOX']);
    expect(fort.at(-1)).toBe(23);
    expect(await p.rueckgaengig()).toBe(23);
    for (let i = 0; i < 23; i++) { expect(g.get(`s${i}`).labelIds).toContain('SPAM'); expect(g.get(`s${i}`).labelIds).not.toContain('TRASH'); }
  });
});
