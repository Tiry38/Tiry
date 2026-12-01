// Regressionstests für den Abgleich PC ⇄ Handy (bestätigte Fehler vom 01.12.2026).
// Zeiten bewusst klein und von Hand gesetzt: PC-Stand = PC-Uhr, Handy-Änderungen = Handy-Uhr.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Speicher } from '../src/core/db';
import * as abgleich from '../src/core/abgleich';
import { pcExport, pcImport, handyExport, handyImport } from '../src/core/abgleich';

const eintrag = (mailId: string, zeit: number, durchlauf = 'lauf') => ({ zeit, durchlauf, mailId, absender: 'a@shop.de', betreff: 'x', kategorie: 'werbung' as const,
  sicherheit: 95, stufe: 'regeln', begruendung: 'test', aktionen: ['archivieren' as const], trocken: false, vorherLabels: ['INBOX'], nachherLabels: [], status: 'ok' as const, hinweis: null });

/** PC mit einem Eintrag, Handy hat den ersten PC-Stand (Zeit 5000) übernommen. */
function start() {
  const pc = new Speicher(), handy = new Speicher();
  pc.protokolliere(eintrag('m1', 1000));
  pc.zuPruefenMerken({ mailId: 'p1', zeit: 1000, absender: 'x@y.de', name: 'X', betreff: 'b', snippet: 's', kategorie: 'werbung', sicherheit: 60, begruendung: 'unsicher' });
  expect(pcImport(handy, pcExport(pc, 5000))).toBe(true);
  return { pc, handy };
}

describe('Abgleich PC ⇄ Handy – Regression', () => {
  it('1: Handy-Eintrag, der nach einem PC-Stand wieder angehängt wurde, geht trotzdem zum PC', () => {
    const { pc, handy } = start();
    handy.protokolliere(eintrag('m3', 9000, 'handy-lauf'));      // neuer als der nächste PC-Stand
    expect(pcImport(handy, pcExport(pc, 8000))).toBe(true);        // PC kennt m3 noch nicht
    const h = handyExport(handy, 9500);
    expect(h?.protokoll.map((z) => z.mail_id)).toEqual(['m3']);
    expect(handyImport(pc, h!)).toBe(1);
    expect(pc.protokoll({}).map((e) => e.mailId).sort()).toEqual(['m1', 'm3']);
  });

  it('2: Handy-Arbeit, älter als der PC-Stand aber noch nicht beim PC, bleibt erhalten und geht zum PC', () => {
    const { pc, handy } = start();
    handy.protokolliere(eintrag('m3', 6000, 'handy-lauf'));
    handy.pruefenErledigt('p1', 6000);
    handy.markiereVerarbeitet('m3', 6000);
    handy.regelMerken('gelernt', 'adresse', 'news@shop.de', 'newsletter', 6000);
    // PC legt neuen Stand ab (8000), ohne die Handy-Daten zu kennen
    expect(pcImport(handy, pcExport(pc, 8000))).toBe(true);
    expect(handy.protokoll({}).map((e) => e.mailId).sort()).toEqual(['m1', 'm3']);
    expect(handy.zuPruefen().map((p) => p.mailId)).toEqual([]);
    expect(handy.istVerarbeitet('m3')).toBe(true);
    expect(handy.regeln().some((r) => r.wert === 'news@shop.de')).toBe(true);
    // … und alles kommt beim PC an
    const h = handyExport(handy, 9000)!;
    expect(handyImport(pc, h)).toBe(1);
    expect(pc.zuPruefen()).toHaveLength(0);
    expect(pc.istVerarbeitet('m3')).toBe(true);
    expect(pc.regeln().some((r) => r.wert === 'news@shop.de')).toBe(true);
    // nächster PC-Stand bestätigt die Übernahme: nichts doppelt
    expect(pcImport(handy, pcExport(pc, 10000))).toBe(true);
    expect(handy.protokoll({}).filter((e) => e.mailId === 'm3')).toHaveLength(1);
  });

  it('3: Regel am Handy ausgeschaltet bzw. gelöscht erreicht den PC (Gmail-Filter wird zum Löschen vorgemerkt)', () => {
    const pc = new Speicher(), handy = new Speicher();
    const a = pc.regelMerken('schwarz', 'adresse', 'spam@x.de', 'spam', 1500);
    pc.regelFilter(a.id, 'filter-1');
    pc.regelMerken('gelernt', 'adresse', 'news@shop.de', 'newsletter', 1500);
    const b2 = pc.regelMerken('gelernt', 'adresse', 'aus@shop.de', 'newsletter', 1500);
    pc.regelFilter(b2.id, 'filter-2');
    expect(pcImport(handy, pcExport(pc, 5000))).toBe(true);
    const hb = handy.regeln().find((r) => r.wert === 'news@shop.de')!;
    const ha = handy.regeln().find((r) => r.wert === 'spam@x.de')!;
    const hc = handy.regeln().find((r) => r.wert === 'aus@shop.de')!;
    handy.regelSchalten(hb.id, false, 6000);
    handy.regelSchalten(hc.id, false, 6000);
    handy.regelLoeschen(ha.id, 6000);
    // ein alter PC-Stand dazwischen macht die Handy-Änderung nicht rückgängig
    expect(pcImport(handy, pcExport(pc, 7000))).toBe(true);
    expect(handy.regeln().find((r) => r.wert === 'news@shop.de')?.aktiv).toBe(false);
    expect(handy.regeln().some((r) => r.wert === 'spam@x.de')).toBe(false);
    // zum PC
    handyImport(pc, handyExport(handy, 8000)!);
    expect(pc.regeln().find((r) => r.wert === 'news@shop.de')?.aktiv).toBe(false);
    expect(pc.regeln().find((r) => r.wert === 'aus@shop.de')?.gmailFilterId).toBe(null);
    expect(pc.regeln().some((r) => r.wert === 'spam@x.de')).toBe(false);
    expect(pc.get<string[]>('filterZuLoeschen', []).sort()).toEqual(['filter-1', 'filter-2']);
  });

  it('3b: eine am PC gelöschte Regel kommt vom Handy nicht wieder zurück', () => {
    const pc = new Speicher(), handy = new Speicher();
    const r = pc.regelMerken('gelernt', 'adresse', 'alt@shop.de', 'newsletter', 1500);
    expect(pcImport(handy, pcExport(pc, 5000))).toBe(true);
    pc.regelLoeschen(r.id, 6000);
    handy.protokolliere(eintrag('m9', 6500, 'handy-lauf'));
    handyImport(pc, handyExport(handy, 7000)!);
    expect(pc.regeln().some((x) => x.wert === 'alt@shop.de')).toBe(false);
  });

  it('4: „Rückgängig“ am Handy für einen PC-Eintrag erreicht den PC', () => {
    const { pc, handy } = start();
    const id = handy.protokoll({})[0].id;
    handy.markiereRueckgaengig(id, 6000);
    const h = handyExport(handy, 7000);
    expect(h).not.toBeNull();
    handyImport(pc, h!);
    expect(pc.protokoll({})[0].rueckgaengig).toBe(6000);
    // auch ein PC-Stand dazwischen löscht die Markierung am Handy nicht
    const { pc: pc2, handy: handy2 } = start();
    handy2.markiereRueckgaengig(handy2.protokoll({})[0].id, 6000);
    pcImport(handy2, pcExport(pc2, 8000));
    expect(handy2.protokoll({})[0].rueckgaengig).toBe(6000);
    handyImport(pc2, handyExport(handy2, 9000)!);
    expect(pc2.protokoll({})[0].rueckgaengig).toBe(6000);
  });

  it('5: Einstellungen – die neuere Seite gewinnt, Probelauf bleibt Sache des Handys', () => {
    const pc = new Speicher(), handy = new Speicher();
    pc.speichereEinstellungen({ schwelle: 91 }, 1000);
    expect(pcImport(handy, pcExport(pc, 5000))).toBe(true);
    expect(handy.einstellungen().schwelle).toBe(91);
    handy.speichereEinstellungen({ schwelle: 80, trockenlauf: false }, 6000);
    expect(handy.get<number>('einstellungenZeit', 0)).toBe(6000);
    // alter PC-Stand setzt die Handy-Änderung nicht zurück
    expect(pcImport(handy, pcExport(pc, 7000))).toBe(true);
    expect(handy.einstellungen().schwelle).toBe(80);
    // PC übernimmt die neuere Handy-Einstellung – aber nicht den Probelauf des Handys
    expect(pc.einstellungen().trockenlauf).toBe(true);
    handyImport(pc, handyExport(handy, 8000)!);
    expect(pc.einstellungen().schwelle).toBe(80);
    expect(pc.einstellungen().trockenlauf).toBe(true);
    // später am PC geändert → Handy übernimmt
    pc.speichereEinstellungen({ schwelle: 95 }, 9000);
    expect(pcImport(handy, pcExport(pc, 9500))).toBe(true);
    expect(handy.einstellungen().schwelle).toBe(95);
    expect(handy.einstellungen().trockenlauf).toBe(false);
  });

  it('6: wartendes Hochladen lässt sich sofort ausführen und abwarten (Seitenwechsel, App im Hintergrund)', async () => {
    vi.useFakeTimers();
    try {
      let n = 0;
      const plan = (abgleich as any).spaeterHochladen(async () => { await Promise.resolve(); n++; }, 8000);
      await plan.jetzt();                      // nichts wartet → nichts tun
      expect(n).toBe(0);
      plan.planen(); plan.planen();
      await plan.jetzt();                      // sofort statt nach 8 s
      expect(n).toBe(1);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(n).toBe(1);                       // Timer ist erledigt, nicht doppelt
      plan.planen();
      await vi.advanceTimersByTimeAsync(8000);
      expect(n).toBe(2);
    } finally { vi.useRealTimers(); }
    const kern = readFileSync(join(__dirname, '../web/aufrKern.ts'), 'utf8');
    expect(kern).toMatch(/visibilitychange/);
    expect(kern).toMatch(/sichern:[^\n]*jetzt\(\)/);
  });

  it('7: am Handy startet die Aufräumer-Seite ohne ?ansicht= im Cockpit (Postfach geht dort nicht)', () => {
    const app = readFileSync(join(__dirname, '../src/renderer/app.ts'), 'utf8');
    const zeile = app.split('\n').find((l) => l.includes("zeigeAnsicht(new URLSearchParams(location.search).get('ansicht')"))!;
    expect(zeile).toMatch(/z\.handy/);
  });
});

import { Aufraeumer as Dienst } from '../src/core/service';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Speicher as Db } from '../src/core/db';
import { datenNachricht as dn, HANDY_DATEN as HD } from '../src/core/abgleich';
describe('Dienst: Folgen des Handy-Abgleichs', () => {
  it('Gmail-Filter einer am Handy ausgeschalteten Regel wird am PC gelöscht', async () => {
    const gmail = new SpeicherGmail(); const db = new Db(':memory:');
    const d = new Dienst({ gmail, db, jetzt: () => Date.now() });
    const fid = await gmail.filterAnlegen({ from: 'x@y.de' }, { addLabelIds: ['TRASH'], removeLabelIds: ['INBOX'] });
    db.set('filterZuLoeschen', [fid]);
    (gmail as any).entwurfDatei = async (b: string) => (b === HD ? JSON.stringify({ v: 1, zeit: Date.now(), protokoll: [], regeln: [], pruefen: [], verarbeitet: [] }) : null);
    await d.abgleichPc();
    expect(gmail.filter.find((f: any) => f.id === fid)).toBeUndefined();
    expect(db.get<string[]>('filterZuLoeschen', [])).toEqual([]);
    void dn;
  });
});
