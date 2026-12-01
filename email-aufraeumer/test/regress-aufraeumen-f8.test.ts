import { it, expect } from 'vitest';
import { SpeicherGmail as FakeGmail } from '../src/core/speicherGmail';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';

it('F8 Scheitert der Gedächtnis-Abgleich, läuft er bei JEDEM Durchgang erneut', async () => {
  let uhr = Date.UTC(2026, 10, 26, 9, 0);
  const gmail = new FakeGmail(); const db = new Speicher(':memory:');
  await gmail.labelAnlegen('Angeln');
  let n = 0; const orig = gmail.listeOrdner.bind(gmail);
  gmail.listeOrdner = async (...a: any[]) => { if (String(a[0]).startsWith('Label_')) { n++; throw new Error('429 rateLimitExceeded'); } return (orig as any)(...a); };
  const dienst = new Aufraeumer({ gmail, db, jetzt: () => uhr });
  dienst.ohneGmailRegeln = true;
  await dienst.starten(); dienst.stoppen();
  for (let i = 0; i < 4; i++) { uhr += 5000; await dienst.tick(); await new Promise((r) => setTimeout(r, 5)); }
  expect(n).toBeLessThanOrEqual(1);
});
