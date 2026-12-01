import { describe, it, expect, vi, afterEach } from 'vitest';
import { SpeicherGmail as FakeGmail } from '../src/core/speicherGmail';
import { Speicher } from '../src/core/db';
import { Aufraeumer } from '../src/core/service';
import type { Mail } from '../src/core/types';

const GUT = 'mx.google.com; dkim=pass header.i=@x; spf=pass smtp.mailfrom=x; dmarc=pass header.from=x';
const NLH = { 'list-unsubscribe': '<https://news.example.de/u/abc>', 'list-unsubscribe-post': 'List-Unsubscribe=One-Click', precedence: 'bulk' };
let uhr = Date.UTC(2026, 10, 26, 9, 0);
let nr = 0;
function mail(von: string, betreff: string, labels = ['INBOX', 'UNREAD'], h: Record<string, string> = {}): Mail {
  nr++;
  return { id: `x${nr}`, threadId: `x${nr}`, labelIds: labels, snippet: '', internalDate: uhr - 1000 + nr, sizeEstimate: 1000,
    headers: { from: von, subject: betreff, 'authentication-results': GUT, ...h } };
}
async function aufbau(scharf = true, G: typeof FakeGmail = FakeGmail) {
  uhr = Date.UTC(2026, 10, 26, 9, 0);
  const gmail = new G(); const db = new Speicher(':memory:');
  gmail.hinzufuegen({ id: 's1', threadId: 's1', labelIds: ['SENT'], snippet: '', internalDate: 0,
    headers: { from: 'tiry@gmail.com', to: 'Mama <mama.thirolf@web.de>', subject: 'Hi' } }, false);
  const dienst = new Aufraeumer({ gmail, db, jetzt: () => uhr, post: async () => ({ status: 200 }) });
  dienst.ohneGmailRegeln = true; // keine Hintergrund-Aufgaben (Filter, Stand) in den Tests
  await dienst.starten(); dienst.stoppen();
  if (scharf) await dienst.scharfSchalten();
  return { gmail, db, dienst, vor: (ms: number) => { uhr += ms; } };
}
afterEach(() => { vi.useRealTimers(); });

describe('Prüfung A', () => {
  it('F1 „Alles einordnen“ schiebt Kontakt- und Weiße-Liste-Mails mit dkim=fail in den SPAM', async () => {
    const t = await aufbau();
    const mama = mail('Mama <mama.thirolf@web.de>', 'Sonntag Essen?', ['INBOX'], { 'authentication-results': 'mx.google.com; dkim=fail header.i=@web.de; spf=pass' });
    const velo = mail('Velocenter <info@velo-center.de>', 'Kassenabschluss', ['INBOX'], { 'authentication-results': 'mx; dkim=pass header.i=@rapidmail.de; dkim=fail header.i=@velo-center.de; spf=pass' });
    t.gmail.hinzufuegen(mama); t.gmail.hinzufuegen(velo);
    await t.dienst.tick();
    expect(t.db.protokoll().find((e) => e.mailId === mama.id)!.status).toBe('geschuetzt');
    await t.dienst.allesEinordnen();
    expect(t.gmail.get(mama.id).labelIds).not.toContain('SPAM');
    expect(t.gmail.get(velo.id).labelIds).not.toContain('SPAM');
  });

  it('F2 „Rückgängig“ direkt nach „Alles einordnen“ wird 8 s später von der Nachlese wieder umgeworfen', async () => {
    const t = await aufbau();
    const a = mail('Shop <info@meinshop.de>', 'Hallo', ['INBOX']);
    t.gmail.hinzufuegen(a); await t.dienst.tick();
    vi.useFakeTimers();
    await t.dienst.allesEinordnen();
    expect(t.gmail.get(a.id).labelIds).not.toContain('INBOX');
    expect(await t.dienst.einordnenRueckgaengig()).toBe(1);
    expect(t.gmail.get(a.id).labelIds).toContain('INBOX');
    await vi.advanceTimersByTimeAsync(9000);
    expect(t.gmail.get(a.id).labelIds).toContain('INBOX');
  });

  it('F3 „Immer weg“ legt Mails mit Stern in den Papierkorb – ohne Verlaufseintrag (kein Zurückholen)', async () => {
    const t = await aufbau();
    const s = mail('Werbe <shop@werbe-xy.de>', 'Wichtig für dich', ['INBOX', 'STARRED']);
    t.gmail.hinzufuegen(s, false);
    const text = await t.dienst.absenderAktion('shop@werbe-xy.de', 'immer_weg');
    expect(t.gmail.get(s.id).labelIds).not.toContain('TRASH');
  });

  it('F4a Altbestand: Versand-Info aus dem Werbe-Tab landet im Papierkorb', async () => {
    const t = await aufbau();
    const v = mail('Shop <info@meinshop.de>', 'Dein Paket ist unterwegs – Tracking 123', ['INBOX', 'CATEGORY_PROMOTIONS'], NLH);
    t.gmail.hinzufuegen(v, false);
    await t.dienst.altbestandVorschau(); await t.dienst.altbestandStarten();
    expect(t.gmail.get(v.id).labelIds).not.toContain('TRASH');
  });

  it('F4b Altbestand: Mahnung einer Firma mit Ordner verlässt den Posteingang', async () => {
    const t = await aufbau();
    for (let i = 0; i < 5; i++) t.gmail.hinzufuegen(mail('Vodafone <noreply@vodafone.de>', `Info ${i}`, ['CATEGORY_UPDATES']), false);
    const m = mail('Vodafone <noreply@vodafone.de>', 'Mahnung – bitte zahlen Sie bis Freitag', ['INBOX', 'CATEGORY_UPDATES']);
    t.gmail.hinzufuegen(m, false);
    await t.dienst.altbestandVorschau(); await t.dienst.altbestandStarten();
    expect(t.gmail.get(m.id).labelIds).toContain('INBOX');
  });

  it('F5 Live: Werbe-Tab-Mail mit Anmeldecode (zeitkritisch) geht in den Papierkorb', async () => {
    const t = await aufbau();
    const c = mail('Shop <info@meinshop.de>', 'Dein Anmeldecode: 482913', ['INBOX', 'UNREAD', 'CATEGORY_PROMOTIONS'], NLH);
    t.gmail.hinzufuegen(c); await t.dienst.tick();
    expect(t.gmail.get(c.id).labelIds).not.toContain('TRASH');
  });

  it('F6 Ordner-Gedächtnis räumt Mails von Kontakten aus dem Posteingang', async () => {
    const t = await aufbau();
    const fam = await t.gmail.labelAnlegen('Familie');
    const m1 = mail('Mama <mama.thirolf@web.de>', 'Urlaubsfotos', ['INBOX']);
    await t.dienst.lerneAusAktion([m1], { ordner: fam } as any);
    const m2 = mail('Mama <mama.thirolf@web.de>', 'Kommst du Sonntag?', ['INBOX', 'UNREAD']);
    t.gmail.hinzufuegen(m2); t.vor(60_000); await t.dienst.tick();
    expect(t.gmail.get(m2.id).labelIds).toContain('INBOX');
  });

  it('F7 Neue Mail einer Firma mit Ordner (Benachrichtigung) verlässt den Posteingang statt nur Etikett', async () => {
    const t = await aufbau();
    for (let i = 0; i < 5; i++) { t.gmail.hinzufuegen(mail('PayPal <service@paypal.de>', `Sie haben eine Zahlung gesendet ${i}`, ['INBOX', 'UNREAD', 'CATEGORY_UPDATES'])); }
    await t.dienst.tick();
    const neu = mail('PayPal <service@paypal.de>', 'Sie haben eine Zahlung gesendet', ['INBOX', 'UNREAD', 'CATEGORY_UPDATES']);
    t.gmail.hinzufuegen(neu); t.vor(10_000); await t.dienst.tick();
    const e = t.db.protokoll().find((x) => x.mailId === neu.id)!;
    expect(t.gmail.get(neu.id).labelIds).toContain('INBOX');
  });

  it('F8 Scheitert der Gedächtnis-Abgleich, läuft er bei JEDEM Durchgang (alle 5 s) erneut', async () => {
    const t = await aufbau();
    await t.gmail.labelAnlegen('Angeln');
    let n = 0; const orig = t.gmail.listeOrdner.bind(t.gmail);
    t.gmail.listeOrdner = async (...a: any[]) => { if (a[0]?.startsWith('Label_')) { n++; throw new Error('429 rateLimitExceeded'); } return (orig as any)(...a); };
    for (let i = 0; i < 4; i++) { t.vor(5000); await t.dienst.tick(); await new Promise((r) => setTimeout(r, 5)); }
    expect(n).toBeLessThanOrEqual(1);
  });

  it('F9 Nachprüfung (massenlauf) schaltet die Meldungen normaler neuer Mails stumm', async () => {
    const t = await aufbau();
    t.dienst.ohneGmailRegeln = false;
    t.gmail.hinzufuegen(mail('A <a@firma-a.de>', 'x', ['INBOX']), false);
    vi.useFakeTimers();
    const p = t.dienst.werbungNachpruefen();
    await vi.advanceTimersByTimeAsync(10);
    let meldungen = 0; t.dienst.on('aktion', () => { meldungen++; });
    t.gmail.hinzufuegen(mail('Sabine <sabine@t-online.de>', 'Frage zum Rad', ['INBOX', 'UNREAD'])); t.vor(5000); await t.dienst.tick();
    await vi.advanceTimersByTimeAsync(20_000); await p;
    expect(meldungen).toBe(1);
  });

  it('F10 Zurückholen entfernt einen später gesetzten Stern', async () => {
    const t = await aufbau();
    const nl = mail('News <news@blatt.de>', 'Wochenrückblick', ['INBOX', 'UNREAD'], NLH);
    t.gmail.hinzufuegen(nl); await t.dienst.tick();
    const e = t.db.protokoll().find((x) => x.mailId === nl.id)!;
    expect(e.aktionen).toContain('archivieren');
    t.gmail.get(nl.id).labelIds.push('STARRED'); // Tiry markiert die Mail später im Archiv
    await t.dienst.rueckgaengig(e.id);
    expect(t.gmail.get(nl.id).labelIds).toContain('STARRED');
  });

  it('F11 Gelöschtes Etikett bleibt im Zwischenspeicher – alle weiteren Aktionen scheitern bis zum Neustart', async () => {
    class Streng extends FakeGmail {
      async modify(id: string, add: string[], remove: string[]) {
        for (const l of add) if (l.startsWith('Label_') && !this.labelListe.some((x) => x.id === l)) throw new Error(`Invalid label: ${l}`);
        return super.modify(id, add, remove);
      }
    }
    const t = await aufbau(true, Streng as any);
    const a = mail('News <news@blatt.de>', 'Ausgabe 1', ['INBOX', 'UNREAD'], NLH);
    t.gmail.hinzufuegen(a); await t.dienst.tick();
    const lid = t.gmail.labelListe.find((l) => l.name === 'Aufräumer/Newsletter')!.id;
    t.gmail.get(a.id).labelIds = t.gmail.get(a.id).labelIds.filter((l) => l !== lid); // Tiry hat die Mail umsortiert → Etikett leer
    const weg = await t.dienst.leereOrdnerLoeschen();
    const b = mail('News <news@blatt.de>', 'Ausgabe 2', ['INBOX', 'UNREAD'], NLH);
    t.gmail.hinzufuegen(b); t.vor(5000); await t.dienst.tick();
    const e = t.db.protokoll().find((x) => x.mailId === b.id)!;
    expect(e.status).toBe('ok');
  });

  it('F12 Stilles Einordnen (gelesenEinordnen) lässt sich nicht rückgängig machen', async () => {
    const t = await aufbau();
    const a = mail('Shop <info@meinshop.de>', 'Hallo', ['INBOX']);
    t.gmail.hinzufuegen(a); await t.dienst.tick();
    await (t.dienst as any).gelesenNachEinordnen();
    expect(t.gmail.get(a.id).labelIds).not.toContain('INBOX');
    const n = await t.dienst.einordnenRueckgaengig();
    expect(t.gmail.get(a.id).labelIds).toContain('INBOX');
  });
});

describe('Nachkontrolle (eigene Zusatztests)', () => {
  it('Ordner direkt in Gmail gelöscht: gemerkte Label-ID wird verworfen, die Aktion klappt trotzdem', async () => {
    class Streng extends FakeGmail {
      async modify(id: string, add: string[], remove: string[]) {
        for (const l of add) if (l.startsWith('Label_') && !this.labelListe.some((x) => x.id === l)) throw new Error(`Invalid label: ${l}`);
        return super.modify(id, add, remove);
      }
    }
    const t = await aufbau(true, Streng as any);
    const a = mail('News <news@blatt.de>', 'Ausgabe 1', ['INBOX', 'UNREAD'], NLH);
    t.gmail.hinzufuegen(a); await t.dienst.tick();
    const lid = t.gmail.labelListe.find((l) => l.name === 'Aufräumer/Newsletter')!.id;
    await t.gmail.labelLoeschen!(lid); // Tiry löscht den Ordner direkt in Gmail
    const b = mail('News <news@blatt.de>', 'Ausgabe 2', ['INBOX', 'UNREAD'], NLH);
    t.gmail.hinzufuegen(b); t.vor(5000); await t.dienst.tick();
    expect(t.db.protokoll().find((x) => x.mailId === b.id)!.status).toBe('ok');
  });

  it('Anhalten während eines laufenden Durchgangs: danach wird nichts neu geplant, Status bleibt „angehalten“', async () => {
    const t = await aufbau();
    let freigeben!: () => void;
    const haengt = new Promise<void>((r) => { freigeben = r; });
    const orig = t.dienst.tick.bind(t.dienst);
    (t.dienst as any).tick = async () => { await haengt; return orig(); };
    vi.useFakeTimers();
    (t.dienst as any).planeNaechsten();
    await vi.advanceTimersByTimeAsync(600_000); // Timer feuert, Durchgang hängt
    t.dienst.stoppen();
    freigeben(); await vi.advanceTimersByTimeAsync(10);
    expect((t.dienst as any).timer).toBeNull();
    expect(t.dienst.statusInfo().status).toBe('angehalten');
  });
});
