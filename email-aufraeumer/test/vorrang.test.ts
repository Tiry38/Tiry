import { describe, it, expect } from 'vitest';
import { Drossel } from '../src/core/gmail';

describe('Überholspur für Klicks (Ordner öffnen, Zurückholen)', () => {
  it('ein Klick wartet nicht hinter einer langen Hintergrund-Schlange', async () => {
    let uhr = 0; const gewartet: number[] = [];
    const d = new Drossel(10, 10, () => uhr, async (ms) => { gewartet.push(ms); uhr += ms; });
    // Hintergrund: 20 Aufrufe à 5 Einheiten bei 10/s → ~9 s Stau
    const hinten = Array.from({ length: 20 }, () => d.nimm(5));
    const start = uhr;
    await d.nimm(5, true);
    expect(uhr - start).toBe(0);          // Klick sofort dran
    await Promise.all(hinten);
    expect(uhr).toBeGreaterThan(8000);    // Hintergrund läuft trotzdem gedrosselt weiter
  });
  it('auch mit Vorrang: wenn Google gesperrt hat, wird die Sperre abgewartet', async () => {
    let uhr = 0;
    const d = new Drossel(10, 10, () => uhr, async (ms) => { uhr += ms; });
    d.pause(20_000);
    await d.nimm(5, true);
    expect(uhr).toBeGreaterThanOrEqual(20_000);
  });
});
