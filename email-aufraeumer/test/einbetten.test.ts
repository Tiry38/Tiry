import { describe, it, expect } from 'vitest';
import { baueMail } from '../src/core/mime';

describe('Gestaltete Mail mit eingebetteten Bildern', () => {
  it('Bilder stecken in der Mail (multipart/related, Content-ID) – keine „Bilder laden?“-Frage beim Empfänger', () => {
    const raw = baueMail({ von: 'a@b.de', an: ['c@d.de'], betreff: 'Hallo', text: 'Text', html: '<img src="cid:nachtsee@tirys-mails">',
      bilder: [{ cid: 'nachtsee@tirys-mails', mime: 'image/gif', name: 'nachtsee.gif', daten: new Uint8Array([71, 73, 70]) }] });
    expect(raw).toContain('multipart/alternative');
    expect(raw).toContain('multipart/related; type="text/html"');
    expect(raw).toContain('Content-ID: <nachtsee@tirys-mails>');
    expect(raw).toContain('Content-Disposition: inline; filename="nachtsee.gif"');
    expect(raw).toContain('R0lG'); // „GIF“ in base64
  });
});
