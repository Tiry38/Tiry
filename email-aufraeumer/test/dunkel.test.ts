import { describe, it, expect } from 'vitest';
import { dunkelMarkieren, schonDunkel } from '../src/core/dunkel';
import { vorlageHtml } from '../src/core/vorlage';

describe('Dunkle Mail-Anzeige', () => {
  it('macht helle Flächen dunkel und dunkle Schrift hell', () => {
    const r = dunkelMarkieren('<td style="background:#ffffff;color:#222222">x</td><table bgcolor="#f3f1ee"><font color="#000">y</font></table>');
    const farben = [...r.matchAll(/#[0-9a-f]{6}/g)].map((m) => parseInt(m[0].slice(1, 3), 16));
    expect(farben[0]).toBeLessThan(40);
    expect(farben[1]).toBeGreaterThan(180);
    expect(farben[2]).toBeLessThan(50);
    expect(farben[3]).toBeGreaterThan(180);
  });
  it('lässt kräftige Flächen (Velocenter-Rot), helle Schrift und Bilder in Ruhe', () => {
    const h = '<td style="background:#c8102e;color:#fff">VELOCENTER</td><img src="a.jpg" style="width:100%">';
    expect(dunkelMarkieren(h)).toBe(h);
  });
  it('fasst normalen Text nicht an', () => {
    expect(dunkelMarkieren('<p>Die Farbe red ist schön</p>')).toBe('<p>Die Farbe red ist schön</p>');
  });
  it('lässt dunkel gestaltete Mails unverändert (keine graubraunen Flächen)', () => {
    const eigen = '<html><head><meta name="color-scheme" content="dark"></head><body style="background:#07090c"><table bgcolor="#0b0e12"><tr><td style="color:#c3c8d0">x</td></tr></table></body></html>';
    expect(dunkelMarkieren(eigen)).toBe(eigen);
    const dunkelGrund = '<body><table bgcolor="#111111"><tr><td style="background:#0b0e12;color:#ddd">x</td></tr></table></body>';
    expect(dunkelMarkieren(dunkelGrund)).toBe(dunkelGrund);
  });
  it('eigene Mails aus Tiry\'s Mails werden 1:1 angezeigt', () => {
    const mail = vorlageHtml({ betreff: 'Grillparty', text: 'Jungs,\n\nfreut euch auf Montag.', vonName: 'Tiry', signatur: { name: 'Max Muster', mobil: '0170 1234567' } });
    expect(schonDunkel(mail)).toBe(true);
    expect(dunkelMarkieren(mail)).toBe(mail);
  });
});
