import { describe, it, expect } from 'vitest';
import { Ausfuehrer } from '../src/core/actions';
import { SpeicherGmail } from '../src/core/speicherGmail';

describe('labelId', () => {
  it('legt Firmen-Ordner in Großbuchstaben (SKY, DHL) als eigenes Label an', async () => {
    const g = new SpeicherGmail();
    const a = new Ausfuehrer(g as any, {} as any, { eigeneAdresse: () => 'ich@x.de' });
    const sky = await a.labelId('SKY');
    expect(sky).not.toBe('SKY');
    expect((await g.labels()).some((l) => l.name === 'SKY' && l.id === sky)).toBe(true);
    expect(await a.labelId('DHL')).not.toBe('DHL');
  });
  it('reicht echte System-Labels unverändert durch', async () => {
    const a = new Ausfuehrer(new SpeicherGmail() as any, {} as any, { eigeneAdresse: () => 'ich@x.de' });
    for (const n of ['INBOX', 'SPAM', 'UNREAD', 'CATEGORY_PROMOTIONS']) expect(await a.labelId(n)).toBe(n);
  });
});
