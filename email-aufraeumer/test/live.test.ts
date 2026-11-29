import { describe, it, expect } from 'vitest';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';
import { STAND_BETREFF, HANDY_STAND_BETREFF } from '../src/core/stand';

/** PC und Handy teilen sich ein Gmail-Postfach – wie in echt. */
function zweiGeraete() {
  const gmail = new SpeicherGmail();
  const pc = new Aufraeumer({ gmail, db: new Speicher(), post: async () => ({ status: 200 }) } as any);
  const handy = new Aufraeumer({ gmail, db: new Speicher(), post: async () => ({ status: 200 }) } as any);
  handy.ohneGmailRegeln = true;
  for (let i = 0; i < 30; i++) gmail.hinzufuegen({ id: `m${i}`, threadId: `m${i}`, labelIds: ['INBOX', 'UNREAD'], snippet: '', internalDate: Date.now(),
    headers: { from: `Shop <info@laden${i % 3}.de>`, subject: `Mail ${i}` } }, false);
  return { gmail, pc, handy };
}

describe('Live-Abgleich PC ⇄ Handy', () => {
  it('Handy sieht „Alles einordnen“ vom PC – während es läuft und wenn es fertig ist', async () => {
    const { pc, handy } = zweiGeraete();
    const gesehen: string[] = [];
    handy.on('einordnen', (d: any) => { if (d?.fern === 'pc') gesehen.push(d.phase); });
    // während der Arbeit: Stand ablegen, Handy liest
    const lauf = pc.allesEinordnen();
    await pc.standSchreiben(); await handy.fernLesen();
    await lauf;
    await pc.standSchreiben(); await handy.fernLesen();
    expect(handy.zurAnzeige('einordnen')).toMatchObject({ phase: 'fertig', fern: 'pc', gesamt: 30 });
    expect(gesehen.at(-1)).toBe('fertig');
  });
  it('das Handy überschreibt nie den Stand des PC und schreibt nur, solange es selbst arbeitet', async () => {
    const { gmail, pc, handy } = zweiGeraete();
    await pc.standSchreiben();
    handy.standBald(); await new Promise((r) => setTimeout(r, 1700));
    expect(await gmail.standText!(HANDY_STAND_BETREFF)).toBeNull();
    expect(await gmail.standText!(STAND_BETREFF)).toContain('TIRYS-MAILS-STAND');
    await handy.standSchreiben();
    await pc.fernLesen();
    expect(pc.fern?.von).toBe('handy');
  });
});
