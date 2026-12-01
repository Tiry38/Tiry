// Funde der dritten Kontrolle (unabhängige Nachprüfung) – jeder Test war am Stand davor rot
import { describe, it, expect } from 'vitest';
import { Speicher } from '../src/core/db';
import { pcExport, pcImport } from '../src/core/abgleich';

describe('Kontrolle 3', () => {
  it('am PC gelöschte bzw. ausgeschaltete Regel kommt am Handy nicht wieder', () => {
    for (const art of ['loeschen', 'aus'] as const) {
      const pc = new Speicher(':memory:'), handy = new Speicher(':memory:');
      const r = pc.regelMerken('schwarz', 'adresse', 'werbung@shop.de', 'werbung', 6000);
      pcImport(handy, pcExport(pc, 7000));
      expect(handy.regeln()).toHaveLength(1);
      if (art === 'loeschen') pc.regelLoeschen(r.id, 8000); else pc.regelSchalten(r.id, false, 8000);
      pcImport(handy, pcExport(pc, 9000));
      if (art === 'loeschen') expect(handy.regeln()).toHaveLength(0);
      else expect(handy.regeln()[0].aktiv).toBe(false);
    }
  });
});

import { SpeicherGmail } from '../src/core/speicherGmail';
import { Aufraeumer } from '../src/core/service';
import { Postfach } from '../src/core/postfach';
import type { Mail } from '../src/core/types';
class Streng extends SpeicherGmail {
  async modify(id: string, add: string[], remove: string[]) {
    for (const l of add) if (l.startsWith('Label_') && !this.labelListe.some((x) => x.id === l)) throw new Error(`Invalid label: ${l}`);
    return super.modify(id, add, remove);
  }
}
const jetzt = Date.UTC(2026, 11, 1, 9);
const mail = (id: string, von: string, betreff: string): Mail => ({ id, threadId: id, labelIds: ['INBOX', 'UNREAD'], snippet: '', internalDate: jetzt,
  headers: { from: von, subject: betreff, 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } });
async function aufbau() {
  let uhr = jetzt;
  const gmail = new Streng(); const db = new Speicher(':memory:');
  const dienst = new Aufraeumer({ gmail, db, jetzt: () => uhr }); dienst.ohneGmailRegeln = true;
  await dienst.starten(); dienst.stoppen(); await dienst.scharfSchalten();
  const post = new Postfach(gmail, () => null, () => 'tiry@gmail.com');
  return { gmail, db, dienst, post, vor: (ms: number) => { uhr += ms; } };
}
describe('Kontrolle 3 – Ordner', () => {
  it('in Gmail gelöschter gelernter Ordner wird NICHT neu angelegt, Mail bleibt im Posteingang', async () => {
    const t = await aufbau();
    const o = await t.gmail.labelAnlegen('Angeln');
    t.gmail.hinzufuegen(mail('a1', 'Angelplatz <info@angelplatz.de>', 'Neuheiten')); await t.dienst.tick();
    await t.post.aktion(['a1'], { ordner: o }); await t.dienst.lerneAusAktion([t.gmail.get('a1')], { ordner: o });
    t.gmail.hinzufuegen(mail('a2', 'Angelplatz <info@angelplatz.de>', 'Neuheiten 2')); t.vor(10_000); await t.dienst.tick();
    expect(t.gmail.get('a2').labelIds).toContain(o); // Gedächtnis greift
    await t.gmail.labelLoeschen!(o);                   // Tiry löscht den Ordner direkt in Gmail
    t.gmail.hinzufuegen(mail('a3', 'Angelplatz <info@angelplatz.de>', 'Neuheiten 3')); t.vor(10_000); await t.dienst.tick();
    expect(t.gmail.labelListe.some((l) => l.name === 'Angeln')).toBe(false);
    expect(t.gmail.get('a3').labelIds).toContain('INBOX');
  });
});

import { zerlegeVoll } from '../src/core/mime';
import { QUOTE } from '../src/core/gmail';
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');
describe('Kontrolle 3 – weitere Funde', () => {
  it('Fund 3: gelernter Firmen-Ordner – neue Benachrichtigung bleibt im Posteingang (nur Etikett)', async () => {
    const t = await aufbau();
    for (let i = 0; i < 5; i++) { t.gmail.hinzufuegen(mail(`p${i}`, 'PayPal <service@paypal.de>', `Kontoinfo ${i}`)); }
    await t.dienst.tick();
    const o = t.gmail.labelListe.find((l) => l.name === 'PayPal')!.id;
    await t.dienst.lerneAusAktion([t.gmail.get('p0')], { ordner: o });
    t.gmail.hinzufuegen(mail('p9', 'PayPal <service@paypal.de>', 'Kontoinfo neu')); t.vor(10_000); await t.dienst.tick();
    expect(t.gmail.get('p9').labelIds).toEqual(expect.arrayContaining(['INBOX', o]));
  });
  it('Fund 4: Text- und HTML-Fassung als Geschwister in multipart/mixed – Inhalt nur einmal', () => {
    const v = zerlegeVoll({ id: 'm', threadId: 'm', labelIds: [], payload: { mimeType: 'multipart/mixed', headers: [], parts: [
      { mimeType: 'text/plain', headers: [{ name: 'Content-Type', value: 'text/plain; charset=utf-8' }], body: { data: b64('Hallo Tiry') } },
      { mimeType: 'text/html', headers: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: { data: b64('<p>Hallo Tiry</p>') } }] } } as any);
    expect((v.html ?? '').match(/Hallo Tiry/g)).toHaveLength(1);
  });
  it('Fund 5: endgültiges Löschen wird im Kontingent richtig gezählt (50)', () => { expect((QUOTE as any)['messages.batchDelete']).toBe(50); });
  it('Fund 6: Rückgängig im Postfach nimmt einen später gesetzten Stern nicht weg', async () => {
    const g = new SpeicherGmail();
    g.hinzufuegen({ id: 'x', threadId: 'x', labelIds: ['INBOX', 'UNREAD'], snippet: '', internalDate: 1, headers: { from: 'a@b.de', subject: 's' } }, false);
    const p = new Postfach(g, () => null, () => 'ich@x.de');
    await p.aktion(['x'], 'archiv');
    await g.modify('x', ['STARRED'], []);
    await p.rueckgaengig();
    expect(g.get('x').labelIds).toEqual(expect.arrayContaining(['INBOX', 'STARRED']));
  });
});
