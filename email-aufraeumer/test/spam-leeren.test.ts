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

describe('Papierkorb leeren', () => {
  it('löscht alles im Papierkorb endgültig, Mails mit Stern und andere Ordner bleiben', async () => {
    const g = new SpeicherGmail();
    for (let i = 0; i < 5; i++) g.hinzufuegen({ id: `t${i}`, threadId: `t${i}`, labelIds: ['TRASH'], snippet: '', internalDate: i, headers: { from: 'a@b.de', subject: `x${i}` } }, false);
    g.hinzufuegen({ id: 'tstern', threadId: 'tstern', labelIds: ['TRASH', 'STARRED'], snippet: '', internalDate: 9, headers: { from: 'a@b.de', subject: 's' } }, false);
    g.hinzufuegen({ id: 'post', threadId: 'post', labelIds: ['INBOX'], snippet: '', internalDate: 9, headers: { from: 'a@b.de', subject: 'p' } }, false);
    const p = new Postfach(g, () => null, () => 'ich@x.de');
    expect(await p.papierkorbLeeren()).toBe(5);
    expect([...g.mails.keys()].sort()).toEqual(['post', 'tstern']);
    expect(await p.papierkorbLeeren()).toBe(0);
  });
  it('fehlende Erlaubnis → verständliche Meldung mit dem Weg zum Neu-Anmelden', async () => {
    const g = new SpeicherGmail();
    g.hinzufuegen({ id: 't1', threadId: 't1', labelIds: ['TRASH'], snippet: '', internalDate: 1, headers: { from: 'a@b.de', subject: 'x' } }, false);
    (g as any).batchDelete = async () => { throw new Error('Request had insufficient authentication scopes.'); };
    const p = new Postfach(g, () => null, () => 'ich@x.de');
    await expect(p.papierkorbLeeren()).rejects.toThrow(/Neu anmelden/);
    expect(g.mails.has('t1')).toBe(true);
  });
});
