import { describe, it, expect, beforeEach } from 'vitest';
import { versandOderBestellung } from '../src/core/bereich';
import { SpeicherGmail as FakeGmail } from '../src/core/speicherGmail';
import { FAELLE } from './fixtures/mails';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';
import { mitBackoff } from '../src/core/gmail';
import { abmelden, baueMailtoNachricht } from '../src/core/unsubscribe';
import { parseListUnsubscribe } from '../src/core/headers';
import type { Mail } from '../src/core/types';

const TAG = 86400_000;
const fall = (name: string) => structuredClone(FAELLE.find((f) => f.name === name)!.mail);

function aufbau() {
  let uhr = Date.UTC(2026, 10, 26, 9, 0);
  const gmail = new FakeGmail();
  const db = new Speicher(':memory:');
  const posts: Array<{ url: string; body: string }> = [];
  const dienst = new Aufraeumer({ gmail, db, jetzt: () => uhr, post: async (url, body) => { posts.push({ url, body }); return { status: 200 }; } });
  return { gmail, db, dienst, posts, vor: (ms: number) => { uhr += ms; }, uhr: () => uhr };
}

/** Kontakt-Mail im Gesendet-Ordner, damit „Mama“ und „Dennis“ geschützt sind. */
function gesendet(gmail: FakeGmail) {
  gmail.hinzufuegen({ id: 's1', threadId: 's1', labelIds: ['SENT'], snippet: '', internalDate: 0,
    headers: { from: 'tiry@gmail.com', to: 'Mama <mama.thirolf@web.de>, "Dennis K." <dennis.k@gmail.com>', subject: 'Hi' } }, false);
}

async function scharf(t: ReturnType<typeof aufbau>) {
  expect((await t.dienst.scharfSchalten()).ok).toBe(true);
}

describe('Trockenlauf', () => {
  it('verändert nichts und protokolliert, was passieren würde', async () => {
    const t = aufbau(); gesendet(t.gmail);
    await t.dienst.starten(); t.dienst.stoppen();
    for (const f of FAELLE) t.gmail.hinzufuegen(structuredClone(f.mail));
    const vorher = structuredClone([...t.gmail.mails.values()]);
    const n = await t.dienst.tick();
    expect(n).toBe(FAELLE.length);
    expect([...t.gmail.mails.values()]).toEqual(vorher);
    expect(t.gmail.aufrufe.some((a) => /modify|trash|batch/.test(a))).toBe(false);
    const p = t.db.protokoll({ limit: 1000 });
    expect(p.every((e) => e.trocken)).toBe(true);
    const spam = p.find((e) => e.betreff.startsWith('Nur heute 90%'))!;
    expect(spam.aktionen).toEqual(['papierkorb']);
    expect(spam.nachherLabels).toContain('TRASH');
    expect(t.posts.length + t.gmail.gesendet.length).toBe(0);
  });

  it('„Jetzt wirklich aufräumen“ geht sofort und räumt die Mails aus dem Probelauf mit auf', async () => {
    const t = aufbau(); gesendet(t.gmail);
    await t.dienst.starten(); t.dienst.stoppen();
    const spam = fall('Gmail-Spam Krypto'); const mama = fall('Mama (Kontakt)'); const rechnung = fall('Rechnung Vodafone');
    for (const m of [spam, mama, rechnung]) t.gmail.hinzufuegen(m);
    await t.dienst.tick();
    expect(t.gmail.get(spam.id).labelIds).not.toContain('TRASH'); // Probelauf: nichts angefasst
    const r = await t.dienst.scharfSchalten();
    expect(r).toMatchObject({ ok: true, nachgeholt: 1 });
    expect(t.db.einstellungen().trockenlauf).toBe(false);
    expect(t.gmail.get(spam.id).labelIds).toContain('TRASH');
    expect(t.gmail.get(mama.id).labelIds).toEqual(mama.labelIds);
    expect(t.gmail.get(rechnung.id).labelIds).toEqual(rechnung.labelIds);
  });
});

describe('Live-Betrieb', () => {
  let t: ReturnType<typeof aufbau>;
  beforeEach(async () => {
    t = aufbau(); gesendet(t.gmail);
    await t.dienst.starten(); t.dienst.stoppen();
    await scharf(t);
    for (const f of FAELLE) t.gmail.hinzufuegen(structuredClone(f.mail));
    await t.dienst.tick();
  });

  it('keine Rechnung und keine private Mail im Papierkorb – Belege liegen im Ordner „Belege“, Privates bleibt unberührt', () => {
    const belege = t.gmail.labelListe.find((l) => l.name === 'Aufräumer/Belege');
    for (const f of FAELLE.filter((x) => x.niePapierkorb)) {
      const jetzt = t.gmail.get(f.mail.id).labelIds;
      expect(jetzt, f.name).not.toContain('TRASH');
      // Versand/Bestellung bleibt im Posteingang (Tirys Wunsch), andere Belege (Rechnung) gehen nach „Belege“
      const bleibt = !!versandOderBestellung(`${f.mail.headers.subject ?? ''} ${f.mail.snippet}`);
      if (belege && jetzt.includes(belege.id)) expect(jetzt.filter((l) => l !== belege.id), f.name).toEqual(bleibt ? f.mail.labelIds : f.mail.labelIds.filter((l) => l !== 'INBOX'));
      else expect(jetzt, f.name).toEqual(f.mail.labelIds);
    }
  });

  it('Spam, Phishing und Werbung liegen im Papierkorb', () => {
    for (const f of FAELLE.filter((x) => x.erwartet === 'spam' || x.erwartet === 'phishing')) {
      if (f.niePapierkorb) continue;
      expect(t.gmail.get(f.mail.id).labelIds, f.name).toContain('TRASH');
    }
    const w = t.gmail.get(fall('Shop-Werbung').id).labelIds;
    expect(w).toContain('TRASH'); expect(w).not.toContain('INBOX');
  });

  it('Werbung mit Versand-Info oder Bestellung kommt nicht in den Papierkorb, sondern bleibt im Posteingang', async () => {
    const m: Mail = { id: 'wv1', threadId: 'wv1', labelIds: ['INBOX', 'UNREAD', 'CATEGORY_PROMOTIONS'], snippet: 'Sendungsnummer 0034 – jetzt verfolgen', internalDate: Date.now(),
      headers: { from: 'Shop <news@superdeal-shop.de>', subject: 'Deine Bestellung ist unterwegs – 20 % Rabatt auf die nächste!', 'list-unsubscribe': '<https://superdeal-shop.de/u>', 'list-unsubscribe-post': 'List-Unsubscribe=One-Click', 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } };
    t.gmail.hinzufuegen(m);
    await t.dienst.tick();
    const l = t.gmail.get(m.id).labelIds;
    expect(l).not.toContain('TRASH'); expect(l).toContain('INBOX');
  });

  it('unsichere Werbung wartet in „Zu prüfen“ und bleibt unverändert', () => {
    const m = fall('Werbung ohne Header');
    expect(t.gmail.get(m.id).labelIds).toEqual(m.labelIds);
    expect(t.db.zuPruefen().map((p) => p.mailId)).toContain(m.id);
  });

  it('Rückgängig stellt Labels, Ordner und gelesen-Status exakt wieder her', async () => {
    for (const name of ['Shop-Werbung', 'Gmail-Spam Potenzmittel', 'PayPal gefälscht', 'Tech-Newsletter']) {
      const orig = fall(name);
      const e = t.db.protokoll({ limit: 1000 }).find((x) => x.mailId === orig.id)!;
      expect(t.gmail.get(orig.id).labelIds).not.toEqual(orig.labelIds);
      expect((await t.dienst.rueckgaengig(e.id)).ok).toBe(true);
      expect(new Set(t.gmail.get(orig.id).labelIds), name).toEqual(new Set(orig.labelIds));
      expect((await t.dienst.rueckgaengig(e.id)).ok).toBe(false); // nur einmal
    }
  });

  it('ganzen Durchlauf rückgängig machen', async () => {
    const lauf = t.db.protokoll({ limit: 1 })[0].durchlauf;
    const r = await t.dienst.durchlaufRueckgaengig(lauf);
    expect(r.ok).toBeGreaterThan(10); expect(r.fehler).toBe(0);
    for (const f of FAELLE) expect(new Set(t.gmail.get(f.mail.id).labelIds), f.name).toEqual(new Set(f.mail.labelIds));
  });

  it('nach 30 Tagen kein Rückgängig mehr', async () => {
    const e = t.db.protokoll({ limit: 1000 }).find((x) => x.aktionen.includes('papierkorb'))!;
    t.vor(31 * TAG);
    expect((await t.dienst.rueckgaengig(e.id)).ok).toBe(false);
  });
});

describe('Hintergrunddienst', () => {
  it('neue Mail wird beim nächsten Durchlauf (≤ 60 s) eingeordnet und gemeldet', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen();
    const gemeldet: any[] = []; t.dienst.on('aktion', (e) => gemeldet.push(e));
    t.gmail.hinzufuegen(fall('Gmail-Spam Krypto'));
    expect(t.db.einstellungen().intervallSek).toBe(5);
    await t.dienst.tick();
    expect(gemeldet).toHaveLength(1);
    expect(gemeldet[0]).toMatchObject({ kategorie: 'spam', trocken: true });
    await t.dienst.tick(); // nichts doppelt
    expect(gemeldet).toHaveLength(1);
  });

  it('verpasste Mails werden beim Start nachgeholt', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen();
    t.gmail.hinzufuegen(fall('Substack')); t.gmail.hinzufuegen(fall('DHL echt'));
    const t2 = new Aufraeumer({ gmail: t.gmail, db: t.db, jetzt: () => t.uhr() }); // „Neustart“
    await t2.starten(); t2.stoppen();
    expect(t.db.protokoll().length).toBe(2);
  });

  it('historyId zu alt (404) → letzte 14 Tage neu durchsuchen', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen();
    t.gmail.hinzufuegen(fall('Shop-Werbung'));
    t.gmail.historyZuAlt = true;
    await t.dienst.tick();
    expect(t.gmail.aufrufe.some((a) => a.startsWith('liste:newer_than:14d'))).toBe(true);
    expect(t.db.protokoll().length).toBe(1);
    expect(t.dienst.status).toBe('trockenlauf');
  });

  it('Kontakte aus „Gesendet“ schützen deren Mails', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen();
    expect(t.db.istKontakt('mama.thirolf@web.de')).toBe(true);
    expect(t.db.istKontakt('dennis.k@gmail.com')).toBe(true);
    expect(t.db.istKontakt('tiry@gmail.com')).toBe(false);
  });

  it('Quoten-Zähler und Backoff bei 429', async () => {
    let versuche = 0; const log: string[] = [];
    const r = await mitBackoff(async () => { if (++versuche < 3) throw { code: 429 }; return 'ok'; }, { warte: async () => {}, log: (s) => log.push(s) });
    expect(r).toBe('ok'); expect(versuche).toBe(3); expect(log).toHaveLength(2);
    await expect(mitBackoff(async () => { throw { code: 400 }; }, { warte: async () => {} })).rejects.toMatchObject({ code: 400 });
    const db = new Speicher(); db.quoteZaehlen('messages.get', 5); db.quoteZaehlen('messages.get', 5);
    expect(db.quoteHeute()).toMatchObject({ einheiten: 10, aufrufe: 2 });
  });
});

describe('Zu prüfen, Lernen und Gmail-Filter', () => {
  it('„Weg damit“ trainiert eine Regel; nach 3 Bestätigungen Filter – erst nach Zustimmung', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const fragen: any[] = []; t.dienst.on('frage', (f) => fragen.push(f)); t.dienst.filterVerzoegerung = 0;
    for (let i = 0; i < 3; i++) {
      const m: Mail = { ...fall('Werbung ohne Header'), id: `weko${i}` };
      t.gmail.hinzufuegen(m); await t.dienst.tick();
      expect(t.db.zuPruefen().map((p) => p.mailId)).toContain(m.id);
      const r = await t.dienst.entscheide(m.id, 'weg'); await t.dienst.filterFertig();
      expect(r.regel.bestaetigt).toBe(i + 1);
      expect(t.gmail.get(m.id).labelIds).not.toContain('INBOX');
      if (i < 2) t.db.regelSchalten(r.regel.id, true);
      // ab der 2. Mail greift die gelernte Regel (86 % ≥ Schwelle) – trotzdem wird hier jede Mail einzeln bestätigt
      if (i === 0) { t.db.speichereEinstellungen({ schwelle: 99 }); }
    }
    expect(t.gmail.filter).toHaveLength(0);           // ohne Zustimmung kein Filter
    expect(fragen.length).toBeGreaterThan(0);
    t.db.speichereEinstellungen({ filterExportFreigegeben: true });
    const r = await t.dienst.filterExport();
    expect(r.angelegt).toBe(1);
    const f = t.gmail.filter[0];
    expect(f.criteria.from).toBe('werbung@weko.de');
    expect(f.criteria.negatedQuery).toContain('Rechnung');
    expect(f.criteria.negatedQuery).toContain('Sendungsnummer'); // Versand/Bestellung fasst eine Gmail-Regel nie an
    expect(f.criteria.negatedQuery).toContain('Bestellbestätigung');
    expect(f.action.removeLabelIds).toContain('INBOX');
    expect(t.db.regeln().find((x) => x.wert === 'werbung@weko.de')!.gmailFilterId).toBe(f.id);
    // Regel ausschalten löscht den Gmail-Filter
    await t.dienst.regelSchalten(t.db.regeln()[0].id, false);
    expect(t.gmail.filter).toHaveLength(0);
  });

  it('„Behalten“ lernt eine Behalten-Regel, Mail bleibt unverändert', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const m = fall('Werbung ohne Header'); t.gmail.hinzufuegen(m); await t.dienst.tick();
    const r = await t.dienst.entscheide(m.id, 'behalten');
    expect(r.regel).toMatchObject({ art: 'gelernt', kategorie: 'persoenlich' });
    expect(t.gmail.get(m.id).labelIds).toEqual(m.labelIds);
    expect(t.db.zuPruefen()).toHaveLength(0);
  });

  it('im Trockenlauf werden keine Gmail-Filter angelegt', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen();
    t.db.speichereEinstellungen({ filterExportFreigegeben: true });
    await t.dienst.absenderAktion('deals@x.de', 'immer_weg');
    expect(t.gmail.filter).toHaveLength(0);
  });

  it('Papierkorb-Filter: Mails, die Gmail selbst weggeräumt hat, erscheinen im Protokoll und sind rückgängig machbar', async () => {
    const t = aufbau(); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    t.db.speichereEinstellungen({ filterExportFreigegeben: true });
    t.dienst.filterVerzoegerung = 0;
    await t.dienst.absenderAktion('win@bitprofit.top', 'immer_weg'); await t.dienst.filterFertig();
    t.db.speichereEinstellungen({ aktionen: { ...t.db.einstellungen().aktionen, werbung: ['papierkorb'] } });
    const m = fall('Gmail-Spam Krypto'); m.labelIds = ['TRASH', 'UNREAD']; t.gmail.hinzufuegen(m);
    await t.dienst.tick();
    const e = t.db.protokoll()[0];
    expect(e.begruendung).toMatch(/Gmail-Filter/);
    expect((await t.dienst.rueckgaengig(e.id)).ok).toBe(true);
    expect(t.gmail.get(m.id).labelIds).toContain('INBOX');
  });
});

describe('Altbestand', () => {
  it('Vorschau zählt, Lauf nutzt batchModify und lässt Geschütztes in Ruhe', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    for (const f of FAELLE) t.gmail.hinzufuegen(structuredClone(f.mail), false);
    const v = await t.dienst.altbestandVorschau();
    expect(v.phase).toBe('bereit');
    expect(v.gesamt).toBe(FAELLE.length); // ganzes Postfach, nicht nur der Posteingang
    expect(v.ziele.papierkorb).toBeGreaterThan(0);
    expect(v.freiBytes).toBeGreaterThan(0);
    expect(v.zaehler.werbung).toBeGreaterThan(0);
    expect(t.gmail.aufrufe.some((a) => /modify|trash/.test(a))).toBe(false); // Vorschau ändert nichts
    await t.dienst.altbestandStarten();
    expect(t.gmail.aufrufe.some((a) => a.startsWith('batchModify'))).toBe(true);
    for (const f of FAELLE.filter((x) => x.niePapierkorb)) expect(t.gmail.get(f.mail.id).labelIds, f.name).toEqual(f.mail.labelIds);
    expect(t.posts).toHaveLength(0); // kein rückwirkendes Massen-Abmelden
    // Platz schaffen: alte Werbung und Newsletter liegen im Papierkorb, nicht nur im Archiv
    expect(t.gmail.get(fall('Shop-Werbung').id).labelIds).toContain('TRASH');
    expect(t.gmail.get(fall('Tech-Newsletter').id).labelIds).toContain('TRASH');
    expect(t.dienst.altbestand.geschafft!.papierkorb).toBeGreaterThan(0);
  });

  it('auch schon archivierte Mails werden gefunden; Werbung kommt in den Papierkorb', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    t.db.speichereEinstellungen({ altPlatzSchaffen: false });
    const alt = fall('Shop-Werbung'); alt.labelIds = alt.labelIds.filter((l) => l !== 'INBOX'); // liegt schon im Archiv
    const neu = fall('Elektronik-Werbung');
    t.gmail.hinzufuegen(alt, false); t.gmail.hinzufuegen(neu, false);
    const v = await t.dienst.altbestandVorschau();
    expect(v.gesamt).toBe(2);
    await t.dienst.altbestandStarten();
    expect(t.gmail.get(neu.id).labelIds).not.toContain('INBOX');
    expect(t.gmail.get(neu.id).labelIds).toContain('TRASH');
  });
});

describe('Abmelden (Sicherheitsregel 4)', () => {
  const gmail = new FakeGmail();
  it('One-Click-POST nach RFC 8058', async () => {
    const posts: any[] = [];
    const lu = parseListUnsubscribe('<https://x.de/u/1>, <mailto:u@x.de>', 'List-Unsubscribe=One-Click');
    const r = await abmelden(lu, { gmail, eigeneAdresse: 'tiry@gmail.com', phishing: false, post: async (url, body) => { posts.push({ url, body }); return { status: 200 }; } });
    expect(r).toMatchObject({ ok: true, weg: 'one-click' });
    expect(posts[0]).toEqual({ url: 'https://x.de/u/1', body: 'List-Unsubscribe=One-Click' });
  });
  it('mailto als Rückfall', async () => {
    const lu = parseListUnsubscribe('<mailto:abmelden@verein.de?subject=Abmelden%20bitte>', undefined);
    const r = await abmelden(lu, { gmail, eigeneAdresse: 'tiry@gmail.com', phishing: false });
    expect(r).toMatchObject({ ok: true, weg: 'mailto', ziel: 'abmelden@verein.de' });
    expect(gmail.gesendet[0]).toMatch(/To: abmelden@verein.de/);
    expect(gmail.gesendet[0]).toMatch(/Subject: Abmelden bitte/);
  });
  it('reiner Link ohne One-Click wird NICHT geöffnet, http:// wird ignoriert', async () => {
    let aufgerufen = false;
    const post = async () => { aufgerufen = true; return { status: 200 }; };
    expect(await abmelden(parseListUnsubscribe('<https://x.de/u>', undefined), { gmail, eigeneAdresse: 'a@b.de', phishing: false, post })).toMatchObject({ ok: false });
    expect(parseListUnsubscribe('<http://x.de/u>', 'List-Unsubscribe=One-Click')).toBeNull();
    expect(aufgerufen).toBe(false);
  });
  it('bei Phishing nie', async () => {
    const lu = parseListUnsubscribe('<https://x.de/u>', 'List-Unsubscribe=One-Click');
    expect(await abmelden(lu, { gmail, eigeneAdresse: 'a@b.de', phishing: true })).toMatchObject({ ok: false });
  });
  it('mailto mit Header-Injection wird abgewiesen', () => {
    expect(baueMailtoNachricht('mailto:a@b.de%0ABcc:x@y.de', 'me@x.de')).toBeNull();
  });
});

describe('Quote: Drossel und Kontakte-Reihenfolge', () => {
  it('Drossel hält die Einheiten pro Sekunde ein und nutzt Retry-After', async () => {
    const { Drossel, retryAfterMs } = await import('../src/core/gmail');
    let uhr = 0; const gewartet: number[] = [];
    const d = new Drossel(50, 250, () => uhr, async (ms) => { gewartet.push(ms); uhr += ms; });
    for (let i = 0; i < 250; i++) await d.nimm(5); // 1250 Einheiten
    // 250 aus dem Eimer sofort, 1000 weitere bei 50/s → ≈ 20 s
    expect(uhr).toBeGreaterThanOrEqual(19_900);
    expect(uhr).toBeLessThanOrEqual(20_200);
    expect(retryAfterMs({ response: { headers: { 'retry-after': '30' } } })).toBe(30_000);
    expect(retryAfterMs({})).toBeNull();
  });

  it('Backoff wartet bei Minuten-Sperre mindestens so lange wie Google verlangt', async () => {
    let versuche = 0; const wartezeiten: number[] = [];
    const r = await mitBackoff(async () => { if (++versuche < 3) throw { code: 429, response: { headers: { 'retry-after': '45' } } }; return 'ok'; },
      { warte: async (ms) => { wartezeiten.push(ms); } });
    expect(r).toBe('ok');
    expect(Math.min(...wartezeiten)).toBeGreaterThanOrEqual(45_000);
  });

  it('schlägt das Laden der Kontakte fehl, wird keine Mail eingeordnet', async () => {
    const t = aufbau(); gesendet(t.gmail);
    await t.dienst.starten(); t.dienst.stoppen();
    t.db.set('kontakteStand', 0); // Kontakte veraltet
    const echteListe = t.gmail.liste.bind(t.gmail);
    t.gmail.liste = async (q: string, ...rest: any[]) => { if (q.includes('in:sent')) throw { code: 429 }; return (echteListe as any)(q, ...rest); };
    t.gmail.hinzufuegen(fall('Mama (Kontakt)'));
    await t.dienst.tick();
    expect(t.dienst.status).toBe('fehler');
    expect(t.db.protokoll()).toHaveLength(0);
    t.gmail.liste = echteListe as any; // Google wieder erreichbar
    await t.dienst.tick();
    expect(t.db.protokoll()[0]).toMatchObject({ status: 'geschuetzt' });
  });
});


describe('Ordner für Vielschreiber', () => {
  const amazon = (i: number, betreff: string, extra: Partial<Mail> = {}): Mail => ({
    id: `amz${i}`, threadId: `amz${i}`, labelIds: ['INBOX', 'UNREAD', 'CATEGORY_UPDATES'], snippet: '', internalDate: Date.UTC(2026, 10, 1, 8, i),
    headers: { from: `Amazon.de <${i % 2 ? 'bestellbestaetigung' : 'versandbestaetigung'}@amazon.de>`, subject: betreff, 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' }, ...extra,
  });

  it('ab 5 Mails einer Firma: eigener Ordner – auch Bestellungen kommen hinein, nichts wird gelöscht, alles zurückholbar', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    for (let i = 0; i < 4; i++) t.gmail.hinzufuegen(amazon(i, `Versand ${i}`));
    await t.dienst.tick();
    expect(t.gmail.labelListe.find((l) => l.name === 'Amazon')).toBeUndefined(); // erst 4 Mails
    const bestellung = amazon(9, 'Ihre Bestellung #302-9 wurde versandt');
    t.gmail.hinzufuegen(bestellung);
    await t.dienst.tick();
    const ordner = t.gmail.labelListe.find((l) => l.name === 'Amazon')!;
    expect(ordner).toBeDefined();
    const jetzt = t.gmail.get(bestellung.id).labelIds;
    expect(jetzt).toContain(ordner.id);
    expect(jetzt).toContain('INBOX');                    // Versand/Bestellung → bleibt im Posteingang (Tirys Wunsch)
    expect(jetzt).toContain(t.gmail.labelListe.find((l) => l.name === 'Aufräumer/Belege')!.id);
    expect(jetzt).not.toContain('TRASH');
    const e = t.db.protokoll().find((x) => x.mailId === bestellung.id)!;
    expect(e.begruendung).toMatch(/„Amazon“/);
    expect((await t.dienst.rueckgaengig(e.id)).ok).toBe(true);
    expect(new Set(t.gmail.get(bestellung.id).labelIds)).toEqual(new Set(bestellung.labelIds));
  });

  it('Zeitkritisches, Versand und Bestellungen bleiben im Posteingang, eine reine Rechnung geht nach „Belege“', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const mahnung = amazon(20, 'Zahlungserinnerung: Ihre Rechnung ist fällig');
    const heute = amazon(21, 'Ihr Paket wird heute zugestellt');
    const beleg = amazon(22, 'Ihre Rechnung für November');
    const versand = amazon(23, 'Ihr Paket ist unterwegs', { headers: { from: 'DHL Paket <noreply@dhl.de>', subject: 'Ihre Sendung ist unterwegs', 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } });
    const bestellung = amazon(24, 'Ihre Bestellbestätigung');
    for (const m of [mahnung, heute, beleg, versand, bestellung]) t.gmail.hinzufuegen(m);
    await t.dienst.tick();
    expect(t.gmail.get(mahnung.id).labelIds).toContain('INBOX');
    expect(t.gmail.get(heute.id).labelIds).toContain('INBOX');
    expect(t.gmail.get(versand.id).labelIds).toContain('INBOX');
    expect(t.gmail.get(bestellung.id).labelIds).toContain('INBOX');
    expect(t.gmail.get(beleg.id).labelIds).not.toContain('INBOX');
    for (const m of [mahnung, heute, beleg, versand, bestellung]) expect(t.gmail.get(m.id).labelIds).not.toContain('TRASH');
  });

  it('nie für Privatadressen, Kontakte, Stern oder Spam', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const privat = (i: number): Mail => ({ id: `p${i}`, threadId: `p${i}`, labelIds: ['INBOX'], snippet: '', internalDate: i,
      headers: { from: `Freund ${i} <freund${i}@gmail.com>`, subject: 'Hi', 'authentication-results': 'dkim=pass' } });
    for (let i = 0; i < 6; i++) t.gmail.hinzufuegen(privat(i));
    for (let i = 0; i < 6; i++) t.gmail.hinzufuegen({ ...fall('Mama (Kontakt)'), id: `mama${i}` });
    for (let i = 0; i < 6; i++) t.gmail.hinzufuegen({ ...amazon(20 + i, 'Angebot', { labelIds: ['INBOX', 'STARRED'] }) });
    await t.dienst.tick();
    for (let i = 0; i < 6; i++) {
      expect(t.gmail.get(`p${i}`).labelIds).toEqual(['INBOX']);
      expect(t.gmail.get(`mama${i}`).labelIds).toEqual(fall('Mama (Kontakt)').labelIds);
      expect(t.gmail.get(`amz${20 + i}`).labelIds).toEqual(['INBOX', 'STARRED']);
    }
    expect(t.gmail.labelListe.some((l) => ['Gmail', 'Example', 'Freund'].includes(l.name))).toBe(false);
  });

  it('Altbestand: Vorschau zählt Firmen und zeigt die Ordner, Start sortiert sie ein', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    for (let i = 0; i < 7; i++) t.gmail.hinzufuegen(amazon(30 + i, i === 0 ? 'Ihre Rechnung' : `Versand ${i}`), false);
    const v = await t.dienst.altbestandVorschau();
    expect(v.ordner).toEqual([{ name: 'Amazon', anzahl: 7 }]);
    expect(v.ziele.ordner).toBe(7);
    await t.dienst.altbestandStarten();
    const id = t.gmail.labelListe.find((l) => l.name === 'Amazon')!.id;
    for (let i = 0; i < 7; i++) expect(t.gmail.get(`amz${30 + i}`).labelIds).toEqual(expect.arrayContaining([id]));
    expect(t.gmail.get('amz30').labelIds).not.toContain('INBOX'); // auch die Rechnung liegt im Ordner
  });
});

describe('Aufräumen ohne PC (Gmail-Filter)', () => {
  it('Vielschreiber-Werbung und Firmen-Ordner werden zu Gmail-Filtern – erst nach Zustimmung, ausschaltbar', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const absender = (a: string, d: string, kat: string, n: number) => { for (let i = 0; i < n; i++) t.db.absenderZaehlen({ adresse: a, domain: d, name: a, gelesen: false, zeit: 1, kategorie: kat, listUnsub: null } as any); };
    absender('news@zalando.de', 'zalando.de', 'newsletter', 4);
    absender('mama.thirolf@web.de', 'web.de', 'werbung', 5);      // Kontakt + Privat-Adresse: nie
    absender('einmal@shop.de', 'shop.de', 'werbung', 1);          // zu selten
    absender('bestellung@amazon.de', 'amazon.de', 'wichtig', 6);  // Firmen-Ordner
    const plan = t.dienst.autoFilterPlan();
    expect(plan.map((p) => p.von).sort()).toEqual(['amazon.de', 'news@zalando.de']);
    expect(t.gmail.filter).toHaveLength(0);
    await t.dienst.filterExport();
    expect(t.gmail.filter).toHaveLength(0);                       // ohne Zustimmung nichts
    t.db.speichereEinstellungen({ filterExportFreigegeben: true });
    await t.dienst.filterExport();
    const zal = t.gmail.filter.find((f) => f.criteria.from === 'news@zalando.de')!;
    expect(zal.criteria.negatedQuery).toContain('Rechnung');
    expect(zal.action.removeLabelIds).toContain('INBOX');
    const amz = t.gmail.filter.find((f) => f.criteria.from === 'amazon.de')!;
    expect(amz.criteria.negatedQuery).toBeUndefined();            // Bestellungen kommen mit in den Ordner
    expect(t.gmail.labelListe.find((l) => l.id === amz.action.addLabelIds![0])!.name).toBe('Amazon');
    await t.dienst.filterExport();
    expect(t.gmail.filter).toHaveLength(2);                       // keine Doppelten
    expect(await t.dienst.autoFilterEntfernen()).toBe(2);
    expect(t.gmail.filter).toHaveLength(0);
  });
});

describe('Posteingang entrümpeln', () => {
  it('markiert als gelesen, archiviert alte Infos – und macht alles mit einem Klick rückgängig', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const info = await t.gmail.labelAnlegen('Aufräumer/Benachrichtigung');
    t.gmail.hinzufuegen({ id: 'alt1', threadId: 'alt1', labelIds: ['INBOX', 'UNREAD'], snippet: '', internalDate: 1, headers: { from: 'a@b.de', subject: 'alt' } }, false);
    t.gmail.hinzufuegen({ id: 'info1', threadId: 'info1', labelIds: ['INBOX', 'UNREAD', info], snippet: '', internalDate: 1, headers: { from: 'dhl@dhl.de', subject: 'Paket' } }, false);
    const v = await t.dienst.entruempelnVorschau();
    expect(v.phase).toBe('bereit');
    expect(v.archiv).toBe(1);
    expect(t.gmail.get('alt1').labelIds).toContain('UNREAD');          // Vorschau ändert nichts
    await t.dienst.entruempelnStarten();
    expect(t.gmail.get('alt1').labelIds).not.toContain('UNREAD');
    expect(t.gmail.get('alt1').labelIds).toContain('INBOX');           // bleibt, wo sie ist
    expect(t.gmail.get('info1').labelIds).not.toContain('INBOX');      // alte Info im Archiv
    expect(await t.dienst.entruempelnRueckgaengig()).toBeGreaterThan(0);
    expect(t.gmail.get('alt1').labelIds).toContain('UNREAD');
    expect(t.gmail.get('info1').labelIds).toContain('INBOX');
  });
});

describe('Leere Ordner', () => {
  it('werden gelöscht – nicht mit Mails, nicht mit Unterordnern, nicht wenn ein Filter sie befüllt', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    const leer = await t.gmail.labelAnlegen('Alt/Leer');
    const voll = await t.gmail.labelAnlegen('Voll');
    await t.gmail.labelAnlegen('Eltern'); await t.gmail.labelAnlegen('Eltern/Kind');
    const gefiltert = await t.gmail.labelAnlegen('Filterziel');
    await t.gmail.filterAnlegen({ from: 'x@y.de' }, { addLabelIds: [gefiltert], removeLabelIds: [] } as any);
    t.gmail.hinzufuegen({ id: 'v1', threadId: 'v1', labelIds: [voll], snippet: '', internalDate: 1, headers: { from: 'a@b.de', subject: 's' } } as Mail);
    const weg = await t.dienst.leereOrdnerLoeschen();
    const namen = t.gmail.labelListe.map((l) => l.name);
    expect(weg).toContain('Alt/Leer');
    expect(namen).not.toContain('Alt/Leer');
    expect(namen).toEqual(expect.arrayContaining(['Voll', 'Eltern', 'Filterziel']));
    expect(t.gmail.get('v1').labelIds).toContain(voll);
    expect(leer).toBeTruthy();
  });
});

describe('Einordnen schnell', () => {
  it('bekannte Mails werden ohne Einzelabfrage bei Google eingeordnet', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    for (let i = 0; i < 30; i++) t.gmail.hinzufuegen({ id: `sch${i}`, threadId: `sch${i}`, labelIds: ['INBOX'], snippet: 'Hallo', internalDate: 1000 + i,
      headers: { from: `Shop ${i % 3} <info@laden${i % 3}.de>`, subject: `Info ${i}`, 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } } as Mail);
    await t.dienst.tick(); // dabei lernt das Programm die Absender
    const orig = t.gmail.holeMetadaten.bind(t.gmail); let abgefragt = 0;
    t.gmail.holeMetadaten = async (ids: string[]) => { abgefragt += ids.length; return orig(ids); };
    const imPosteingang = (await t.gmail.liste('in:inbox -is:starred')).ids.length;
    const r = await t.dienst.allesEinordnen();
    expect(imPosteingang).toBeGreaterThan(5);
    expect(r.gesamt).toBe(imPosteingang);
    expect(abgefragt).toBe(0);
  });
});

describe('Einordnen schnell (Altbestand)', () => {
  it('Mails, die vor dem Kopf-Speicher sortiert wurden, nutzen den Absender aus dem Verlauf', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    for (let i = 0; i < 12; i++) t.gmail.hinzufuegen({ id: `alt${i}`, threadId: `alt${i}`, labelIds: ['INBOX'], snippet: 'Hallo', internalDate: 2000 + i,
      headers: { from: `Firma <info@firma${i % 2}.de>`, subject: `Info ${i}`, 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } } as Mail);
    await t.dienst.tick();
    t.db.db.exec('DELETE FROM kopf'); // wie vor dem Update
    const orig = t.gmail.holeMetadaten.bind(t.gmail); let abgefragt = 0;
    t.gmail.holeMetadaten = async (ids: string[]) => { abgefragt += ids.length; return orig(ids); };
    const vorher = (await t.gmail.liste('in:inbox -is:starred')).ids.length;
    const r = await t.dienst.allesEinordnen();
    expect(r.gesamt).toBe(vorher);
    expect(abgefragt).toBeLessThan(vorher); // höchstens Mails ohne Verlauf (z. B. eigene) werden abgefragt
  });
});

describe('Einordnen ehrlich', () => {
  it('lehnt Google das Verschieben ab, wird nichts als erledigt gemeldet und der Grund genannt', async () => {
    const t = aufbau(); gesendet(t.gmail); await t.dienst.starten(); t.dienst.stoppen(); await scharf(t);
    for (let i = 0; i < 6; i++) t.gmail.hinzufuegen({ id: `q${i}`, threadId: `q${i}`, labelIds: ['INBOX'], snippet: 'x', internalDate: 3000 + i,
      headers: { from: `Laden <info@laden${i}.de>`, subject: 'Info', 'authentication-results': 'dkim=pass; spf=pass; dmarc=pass' } } as Mail);
    await t.dienst.tick();
    t.gmail.batchModify = async () => { const e: any = new Error("Quota exceeded for quota metric 'Units per minute per user'"); throw e; };
    t.gmail.modify = t.gmail.batchModify as any;
    const vorher = (await t.gmail.liste('in:inbox -is:starred')).ids.length;
    const gemeldet: number[] = []; t.dienst.on('einordnen', (s: any) => gemeldet.push(s.erledigt));
    const r = await t.dienst.allesEinordnen();
    expect(r.gesamt).toBe(0);
    expect(r.fehler).toBe(vorher);
    expect(r.grund).toMatch(/Quota/);
    expect(Math.max(...gemeldet)).toBe(0);
  }, 30000);
});
