import { describe, it, expect } from 'vitest';
import * as G from '../src/core/gedaechtnis';
import { SpeicherGmail as FakeGmail } from '../src/core/speicherGmail';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';
import { Postfach } from '../src/core/postfach';
import { handyImport, handyExport } from '../src/core/abgleich';
import type { Mail } from '../src/core/types';

const TAG = 86400_000;
const jetzt = Date.UTC(2026, 11, 1, 9);
const mm = (absender: string, betreff: string, domain = absender.split('@')[1]) => ({ absender, domain, betreff });

describe('Ordner-Gedächtnis (Logik)', () => {
  it('schon ein Beispiel reicht für denselben Absender', () => {
    const g = G.leer();
    G.beobachte(g, mm('info@3leafs.de', 'Ihre Rechnung für Kevin'), 'Apotheke', jetzt);
    const v = G.vorschlag(g, mm('info@3leafs.de', 'Reservierungsbestätigung'), jetzt)!;
    expect(v.ordner).toBe('Apotheke');
    expect(v.sicherheit).toBeGreaterThanOrEqual(G.SCHWELLE);
    expect(v.grund).toMatch(/eine Mail von info@3leafs\.de nach „Apotheke“/);
  });

  it('dieselbe Firma, verschiedene Ordner: der Betreff entscheidet', () => {
    const g = G.leer();
    for (const b of ['Ihre Rechnung 302-1', 'Rechnung zu Ihrer Bestellung', 'Ihre Rechnung ist da']) G.beobachte(g, mm('konto@amazon.de', b, 'amazon.de'), 'Rechnungen', jetzt);
    for (const b of ['Black Week Angebote', 'Angebote für dich: Angeln', 'Neue Angebote Gaming']) G.beobachte(g, mm('konto@amazon.de', b, 'amazon.de'), 'Shopping', jetzt);
    expect(G.vorschlag(g, mm('konto@amazon.de', 'Ihre Rechnung 302-9'), jetzt)?.ordner).toBe('Rechnungen');
    expect(G.vorschlag(g, mm('konto@amazon.de', 'Angebote der Woche'), jetzt)?.ordner).toBe('Shopping');
    // Betreff passt zu keinem: unsicher → nichts tun
    expect(G.vorschlag(g, mm('konto@amazon.de', 'Willkommen'), jetzt)).toBeNull();
  });

  it('Zurückholen ist ein Gegenbeispiel – nach einer Korrektur handelt es bei einem Beispiel nicht mehr', () => {
    const g = G.leer();
    G.beobachte(g, mm('news@laden.de', 'Neuigkeiten'), 'Shopping', jetzt);
    G.beobachte(g, mm('news@laden.de', 'Neuigkeiten'), null, jetzt + 1000, { aus: 'Shopping' });
    expect(G.vorschlag(g, mm('news@laden.de', 'Neuigkeiten'), jetzt + 2000)).toBeNull();
  });

  it('Firma: andere Adresse derselben Domain erst ab mehreren Beispielen', () => {
    const g = G.leer();
    G.beobachte(g, mm('a@doktorabc.com', 'Rezept genehmigt'), 'Gesundheit', jetzt);
    expect(G.vorschlag(g, mm('b@doktorabc.com', 'Rezept ausgestellt'), jetzt)).toBeNull();
    for (let i = 0; i < 4; i++) G.beobachte(g, mm(`x${i}@doktorabc.com`, 'Rezept'), 'Gesundheit', jetzt);
    const v = G.vorschlag(g, mm('neu@doktorabc.com', 'Ihre Bestellung'), jetzt)!;
    expect(v.ordner).toBe('Gesundheit'); expect(v.ebene).toBe('firma');
  });

  it('Gewohnheit ändert sich: neue Beispiele schlagen alte (Verblassen)', () => {
    const g = G.leer();
    for (let i = 0; i < 3; i++) G.beobachte(g, mm('team@verein.de', 'Training'), 'Alt', jetzt - 400 * TAG);
    for (let i = 0; i < 2; i++) G.beobachte(g, mm('team@verein.de', 'Training'), 'Verein', jetzt);
    expect(G.vorschlag(g, mm('team@verein.de', 'Training'), jetzt)?.ordner).toBe('Verein');
  });

  it('Übersicht und Vergessen', () => {
    const g = G.leer();
    G.beobachte(g, mm('a@b.de', 'x'), 'O', jetzt);
    expect(G.uebersicht(g, jetzt)[0]).toMatchObject({ wer: 'a@b.de', ordner: 'O', beispiele: 1 });
    G.vergiss(g, 'a@b.de', 'absender');
    expect(G.vorschlag(g, mm('a@b.de', 'x'), jetzt)).toBeNull();
  });
});

describe('Ordner-Gedächtnis im Programm', () => {
  const mail = (id: string, von: string, betreff: string, extra: Partial<Mail> = {}): Mail => ({ id, threadId: id, labelIds: ['INBOX', 'UNREAD'], snippet: '', internalDate: jetzt,
    headers: { from: von, subject: betreff, 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' }, ...extra });
  async function aufbau() {
    let uhr = jetzt;
    const gmail = new FakeGmail(); const db = new Speicher(':memory:');
    const dienst = new Aufraeumer({ gmail, db, jetzt: () => uhr });
    await dienst.starten(); dienst.stoppen(); expect((await dienst.scharfSchalten()).ok).toBe(true);
    const post = new Postfach(gmail, () => null, () => 'tiry@gmail.com');
    post.nachAktion = (v, a) => void dienst.lerneAusAktion(v, a);
    return { gmail, db, dienst, post, vor: (ms: number) => { uhr += ms; } };
  }
  const warte = () => new Promise((r) => setTimeout(r, 20));

  it('Tiry legt eine Mail in „Apotheke“ → die nächste vom selben Absender landet von selbst dort; Zurückholen lernt um', async () => {
    const t = await aufbau();
    const ordner = await t.gmail.labelAnlegen('Apotheke');
    const erste = mail('m1', '3Leafs <info@3leafs.de>', 'Ihre Rechnung für Kevin');
    t.gmail.hinzufuegen(erste); await t.dienst.tick();
    await t.post.aktion(['m1'], { ordner }); await warte();
    expect(t.dienst.gedaechtnisUebersicht()[0]).toMatchObject({ wer: 'info@3leafs.de', ordner: 'Apotheke' });

    const zweite = mail('m2', '3Leafs <info@3leafs.de>', 'Ihre Reservierungsbestätigung');
    t.gmail.hinzufuegen(zweite); t.vor(60_000); await t.dienst.tick();
    const l = t.gmail.get('m2').labelIds;
    expect(l).toContain(ordner); expect(l).not.toContain('INBOX');
    const e = t.db.protokoll().find((x) => x.mailId === 'm2')!;
    expect(e.begruendung).toMatch(/^Gelernt: .*„Apotheke“/);

    // Zurückholen im Verlauf → Gegenbeispiel: die nächste Mail bleibt im Posteingang
    expect((await t.dienst.rueckgaengig(e.id)).ok).toBe(true);
    t.gmail.hinzufuegen(mail('m3', '3Leafs <info@3leafs.de>', 'Neuigkeiten von 3Leafs')); t.vor(60_000); await t.dienst.tick();
    expect(t.gmail.get('m3').labelIds).toContain('INBOX');
  });

  it('Versand/Bestellung: nur Ordner-Etikett, bleibt im Posteingang; gelöschter Ordner wird nicht neu angelegt; nie bei Betrug', async () => {
    const t = await aufbau();
    const ordner = await t.gmail.labelAnlegen('Shop');
    t.gmail.hinzufuegen(mail('a1', 'Shop <service@meinshop.de>', 'Newsletter November')); await t.dienst.tick();
    await t.post.aktion(['a1'], { ordner }); await warte();
    t.gmail.hinzufuegen(mail('a2', 'Shop <service@meinshop.de>', 'Ihre Bestellung ist unterwegs – Sendungsnummer 123')); t.vor(60_000); await t.dienst.tick();
    expect(t.gmail.get('a2').labelIds).toEqual(expect.arrayContaining([ordner, 'INBOX']));
    // Ordner gelöscht → nichts mehr verschieben, nicht neu anlegen
    await t.gmail.labelLoeschen!(ordner);
    t.gmail.hinzufuegen(mail('a3', 'Shop <service@meinshop.de>', 'Newsletter Dezember')); t.vor(60_000); await t.dienst.tick();
    expect(t.gmail.labelListe.some((x) => x.name === 'Shop')).toBe(false);
  });

  it('Ordner-Inhalt aus Gmail zählt mit (auch was am Handy oder in Gmail verschoben wurde)', async () => {
    const t = await aufbau();
    const ordner = await t.gmail.labelAnlegen('Angeln');
    for (let i = 0; i < 3; i++) t.gmail.hinzufuegen(mail(`f${i}`, 'Angelplatz <angebote@angelplatz.de>', `Bissanzeiger Angebot ${i}`, { labelIds: [ordner] }), false);
    expect(await t.dienst.gedaechtnisAbgleich()).toBe(3);
    t.gmail.hinzufuegen(mail('f9', 'Angelplatz <angebote@angelplatz.de>', 'Rutenhalter reduziert')); t.vor(60_000); await t.dienst.tick();
    expect(t.gmail.get('f9').labelIds).toContain(ordner);
  });

  it('am Handy Gelerntes geht mit dem Abgleich an den PC', async () => {
    const handy = new Speicher(':memory:'); const pc = new Speicher(':memory:');
    handy.set('gelerntNeu', [{ m: mm('info@verein.de', 'Training Dienstag'), ordner: 'Verein', zeit: jetzt }]);
    const d = handyExport(handy, jetzt + 1000)!;
    expect(d.gelernt).toHaveLength(1);
    handyImport(pc, d);
    expect(G.vorschlag(pc.get('ordnerGedaechtnis', G.leer()), mm('info@verein.de', 'Training Donnerstag'), jetzt)?.ordner).toBe('Verein');
    // derselbe Stand nochmal: nichts doppelt
    handyImport(pc, { ...d, zeit: jetzt + 5000 });
    expect(G.uebersicht(pc.get('ordnerGedaechtnis', G.leer()), jetzt)[0].beispiele).toBe(1);
  });
});
