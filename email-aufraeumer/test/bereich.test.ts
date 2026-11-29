import { describe, it, expect } from 'vitest';
import { zeitkritisch, beleg, maschinenAbsender } from '../src/core/bereich';

describe('Bereiche nach Apple-/HEY-Muster', () => {
  it('Zeitkritisches wird erkannt (bleibt im Posteingang)', () => {
    expect(zeitkritisch('Mahnung: Rechnung 4711 ist fällig')).toBeTruthy();
    expect(zeitkritisch('Ihr Paket wird heute zugestellt')).toBeTruthy();
    expect(zeitkritisch('Ihre TAN lautet 123456')).toBeTruthy();
    expect(zeitkritisch('Terminbestätigung Zahnarzt')).toBeTruthy();
    expect(zeitkritisch('Neuer Standort in Karlsruhe')).toBeNull(); // „tan“ nicht in „Standort“
  });
  it('Belege werden erkannt', () => {
    expect(beleg('Ihre Bestellung #302-9 wurde versandt')).toBeTruthy();
    expect(beleg('Ihre Rechnung für November')).toBeTruthy();
    expect(beleg('Your order has shipped')).toBeTruthy();
    expect(beleg('Hallo Kevin, wie geht es dir?')).toBeNull();
    expect(beleg('Bordercollie gesucht')).toBeNull(); // „order“ nur als ganzes Wort
  });
  it('Automaten-Absender', () => {
    expect(maschinenAbsender('no-reply@amazon.de')).toBe(true);
    expect(maschinenAbsender('versandbestaetigung@amazon.de')).toBe(true);
    expect(maschinenAbsender('stefan@werkstatt-mueller.de')).toBe(false);
  });
});
