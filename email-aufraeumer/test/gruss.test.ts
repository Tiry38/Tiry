import { describe, it, expect } from 'vitest';
import { schonGegruesst, grussText, vorlageHtml } from '../src/core/vorlage';
import { schonGegruesst as imFenster } from '../src/renderer/gruss';

describe('Abschluss-Gruß', () => {
  const faelle: Array<[string, boolean]> = [
    ['Servus Leute,\n\nam Montag ist der Termin, nicht vergessen!', false],
    ['Hallo,\n\nbis Montag.\n\nViele Grüße\nKevin', true],
    ['Danke!\n\nLG', true],
    ['Bis dann', true],
    ['Das Gerät grüßt beim Start mit einem Ton. Kannst du es prüfen?', false],
  ];
  it('erkennt einen eigenen Gruß am Ende (Mail und Schreibfenster gleich)', () => {
    for (const [t, ja] of faelle) { expect(schonGegruesst(t)).toBe(ja); expect(imFenster(t)).toBe(ja); }
  });
  it('setzt „Mit freundlichen Grüßen“ + Name, aber nicht doppelt', () => {
    expect(grussText('Max Muster')).toBe('Mit freundlichen Grüßen\nMax Muster');
    const mit = vorlageHtml({ betreff: 'x', text: 'Termin am Montag!', vonName: 'Tiry', signatur: { name: 'Max Muster' } });
    expect(mit).toContain('Mit freundlichen Grüßen<br>');
    const ohne = vorlageHtml({ betreff: 'x', text: 'Termin am Montag!\n\nViele Grüße\nMax', vonName: 'Tiry', signatur: { name: 'Max Muster' } });
    expect(ohne).not.toContain('Mit freundlichen Grüßen');
  });
});
