import { describe, it, expect } from 'vitest';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';

function aufbau() {
  const gmail = new SpeicherGmail(); const db = new Speicher();
  const dienst = new Aufraeumer({ gmail, db, post: async () => ({ status: 200 }) } as any);
  const offen = (id: string, absender: string, kategorie: any) => {
    gmail.hinzufuegen({ id, threadId: id, labelIds: ['INBOX'], snippet: '', internalDate: Date.now(), headers: { from: `X <${absender}>`, subject: id } }, false);
    db.zuPruefenMerken({ mailId: id, zeit: Date.now(), absender, name: 'X', betreff: id, snippet: '', kategorie, sicherheit: 60, begruendung: '' });
  };
  return { gmail, db, dienst, offen };
}

describe('Du entscheidest – pro Absender statt pro Mail', () => {
  it('eine Entscheidung erledigt alle offenen Mails des Absenders', async () => {
    const { db, dienst, offen } = aufbau();
    for (let i = 0; i < 5; i++) offen(`z${i}`, 'news@shop.de', 'werbung');
    offen('m1', 'mama@web.de', 'persoenlich');
    const r = await dienst.entscheide('z0', 'weg');
    expect(r.anzahl).toBe(5);
    expect(db.zuPruefen().map((p) => p.mailId)).toEqual(['m1']);
    expect(db.statistik().zuPruefenAbsender).toBe(1);
  });
  it('„Alle wie vorgeschlagen“ leert die Liste: Werbung weg, Persönliches bleibt', async () => {
    const { gmail, db, dienst, offen } = aufbau();
    for (let i = 0; i < 3; i++) offen(`w${i}`, 'deals@laden.de', 'werbung');
    offen('p1', 'kumpel@gmx.de', 'persoenlich');
    const r = await dienst.alleWieVorgeschlagen();
    expect(r).toMatchObject({ absender: 2, weg: 1, behalten: 1, mails: 4 });
    expect(db.zuPruefen()).toHaveLength(0);
    expect(gmail.mails.get('p1')!.labelIds).toContain('INBOX');
  });
});
