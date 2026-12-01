// Regressionstests für nachgewiesene Fehler beim Lesen, Schreiben und Senden (Prüfbericht Dezember 2026).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { SpeicherGmail } from '../src/core/speicherGmail';
import { Postfach } from '../src/core/postfach';
import { baueMail, zerlegeVoll } from '../src/core/mime';
import { dekodiereMimeWort, parseAdressListe } from '../src/core/headers';
import { trenneZitat } from '../src/core/zitat';
import * as oberflaeche from '../src/renderer/zitat';
import { vorlageHtml } from '../src/core/vorlage';
import { dunkelMarkieren } from '../src/core/dunkel';
import { erzeugeWebGmail } from '../web/gmailWeb';
import type { Mail } from '../src/core/types';

afterEach(() => vi.unstubAllGlobals());

const b64url = (s: string | Uint8Array) => {
  const b = typeof s === 'string' ? new TextEncoder().encode(s) : s;
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
/** Kopfbereich einer gebauten Mail entfaltet (CRLF + Leerraum → ein Leerzeichen). */
const kopfzeilen = (raw: string) => raw.split('\r\n\r\n')[0];
const kopf = (raw: string, name: string) => {
  const ent = kopfzeilen(raw).replace(/\r\n[ \t]/g, ' ');
  return new RegExp(`^${name}: (.*)$`, 'mi').exec(ent)?.[1] ?? '';
};

function mail(id: string, h: Record<string, string>, labels = ['INBOX']): Mail {
  return { id, threadId: `t-${id}`, labelIds: labels, snippet: '', internalDate: 1000, headers: { subject: 'Hallo', 'message-id': `<${id}@x>`, ...h } };
}
function aufbau() {
  const g = new SpeicherGmail();
  const p = new Postfach(g, () => null, () => 'Tiry <tiry@gmail.com>');
  return { g, p };
}

describe('1 – Namen mit Komma in Adressen', () => {
  it('Senden an "Mustermann, Max" <max@kunde.de> klappt und bleibt richtig gequotet', async () => {
    const { g, p } = aufbau();
    await p.senden({ an: ['"Mustermann, Max" <max@kunde.de>'], betreff: 'Angebot', text: 'Hallo', gestaltet: false });
    expect(kopf(g.gesendet[0], 'To')).toBe('"Mustermann, Max" <max@kunde.de>');
  });

  it('Oberfläche zerlegt stur an Kommas – Senden setzt die Teile trotzdem richtig zusammen', async () => {
    const { g, p } = aufbau();
    await p.senden({ an: ['"Mustermann', 'Max" <max@kunde.de>', 'b@x.de'], cc: ['Rose Bikes', 'Service <s@rose.de>'], betreff: 'x', text: 'y', gestaltet: false });
    expect(kopf(g.gesendet[0], 'To')).toBe('"Mustermann, Max" <max@kunde.de>, b@x.de');
    expect(kopf(g.gesendet[0], 'Cc')).toBe('"Rose Bikes, Service" <s@rose.de>');
  });

  it('baueMail setzt Anführungszeichen bei Sonderzeichen im Namen wieder', () => {
    const raw = baueMail({ von: 'tiry@gmail.com', an: ['"Rose Bikes, Service" <s@rose.de>', '"Dr. A. Muster" <a@m.de>'], betreff: 'x', text: 'y' });
    expect(kopf(raw, 'To')).toBe('"Rose Bikes, Service" <s@rose.de>, "Dr. A. Muster" <a@m.de>');
    expect(parseAdressListe(kopf(raw, 'To')).map((a) => a.adresse)).toEqual(['s@rose.de', 'a@m.de']);
  });

  it('Entwurf speichern und wieder öffnen behält den Namen mit Komma', async () => {
    const { g, p } = aufbau();
    await p.entwurfSpeichern({ an: ['"Mustermann, Max" <max@kunde.de>'], betreff: 'E', text: 'T' });
    const id = [...g.mails.values()].find((m) => m.labelIds.includes('DRAFT'))!.id;
    const e = await p.entwurfOeffnen(id);
    expect(e.an).toEqual(['"Mustermann, Max" <max@kunde.de>']);
  });

  it('Allen antworten: Cc mit Komma-Namen wird gequotet', async () => {
    const { g, p } = aufbau();
    g.hinzufuegen(mail('a', { from: 'Kunde <k@kunde.de>', to: 'tiry@gmail.com, "Rose Bikes, Service" <s@rose.de>' }));
    const v = await p.vorlage('a', 'allen');
    expect(v.cc).toEqual(['"Rose Bikes, Service" <s@rose.de>']);
  });
});

describe('2 – lange Kopfzeilen werden gefaltet', () => {
  it('To mit vielen Empfängern, langer Umlaut-Betreff und lange References: keine Zeile über 998 Zeichen', () => {
    const an = Array.from({ length: 80 }, (_, i) => `Empfänger Nummer ${i} <person${i}@beispiel-firma.de>`);
    const betreff = 'Größenänderung '.repeat(60).trim();
    const refs = Array.from({ length: 120 }, (_, i) => `<id${i}.abcdef@mail.gmail.com>`).join(' ');
    const raw = baueMail({ von: 'tiry@gmail.com', an, betreff, text: 'x', references: refs, inReplyTo: '<id119.abcdef@mail.gmail.com>' });
    for (const z of kopfzeilen(raw).split('\r\n')) expect(z.length).toBeLessThanOrEqual(998);
    expect(parseAdressListe(kopf(raw, 'To')).length).toBe(80);
    for (const w of kopfzeilen(raw).match(/=\?[^?]+\?[BQ]\?[^?]*\?=/g) ?? []) expect(w.length).toBeLessThanOrEqual(75);
    expect(dekodiereMimeWort(kopf(raw, 'Subject'))).toBe(betreff);
    const r = kopf(raw, 'References').split(' ');
    expect(r[0]).toBe('<id0.abcdef@mail.gmail.com>');
    expect(r[r.length - 1]).toBe('<id119.abcdef@mail.gmail.com>');
    expect(r.length).toBeLessThanOrEqual(11);
  });
});

describe('3 – eigener Text „Am … schrieb …:“ ist kein Zitat', () => {
  it('ohne „>“-Zeilen danach bleibt alles eigener Text (PC und Oberfläche gleich)', () => {
    const t = 'Hallo Max,\n\nAm Freitag schrieb mir Shimano:\nDie Teile kommen Montag.\n\nGruß';
    expect(trenneZitat(t)).toEqual({ eigen: t, zitat: '' });
    expect(oberflaeche.trenneZitat(t)).toEqual({ eigen: t, zitat: '' });
  });
  it('echtes Zitat und Weiterleitung werden weiter erkannt – auch nach einem Schein-Kopf', () => {
    const t = 'Am Freitag schrieb mir Shimano:\nkommt Montag.\n\nAm Montag, 30. November 2026 um 14:22 schrieb Max <m@x.de>:\n> Hallo';
    expect(trenneZitat(t).zitat.startsWith('Am Montag')).toBe(true);
    expect(oberflaeche.trenneZitat(t)).toEqual(trenneZitat(t));
    const w = 'Siehe unten\n\n---------- Weitergeleitete Nachricht ----------\nVon: Max <m@x.de>\nDatum: heute\n\nText';
    expect(trenneZitat(w).eigen).toBe('Siehe unten');
    expect(oberflaeche.trenneZitat(w)).toEqual(trenneZitat(w));
  });
});

describe('4/5 – MIME: mehrere Textteile, Anhänge mit Content-ID', () => {
  const teil = (mimeType: string, daten: string, h: Array<{ name: string; value: string }> = []) => ({ mimeType, headers: [{ name: 'Content-Type', value: `${mimeType}; charset=UTF-8` }, ...h], body: { data: b64url(daten) } });
  it('iOS: multipart/mixed [html, Foto, html] – beide HTML-Teile bleiben, Foto dazwischen', () => {
    const v = zerlegeVoll({ id: 'i', threadId: 't', payload: { mimeType: 'multipart/mixed', headers: [], parts: [
      teil('text/html', '<p>Teil eins</p>'),
      { mimeType: 'image/jpeg', filename: 'foto.jpg', headers: [{ name: 'Content-Disposition', value: 'inline; filename=foto.jpg' }, { name: 'Content-ID', value: '<foto1>' }], body: { attachmentId: 'A1', size: 100 } },
      teil('text/html', '<p>Teil zwei</p>'),
    ] } });
    expect(v.html).toContain('Teil eins');
    expect(v.html).toContain('Teil zwei');
    expect(v.html!.indexOf('cid:foto1')).toBeGreaterThan(v.html!.indexOf('Teil eins'));
    expect(v.html!.indexOf('cid:foto1')).toBeLessThan(v.html!.indexOf('Teil zwei'));
    expect(v.anhaenge[0].inline).toBe(true);
  });
  it('text/plain-Teile in multipart/mixed werden aneinandergehängt', () => {
    const v = zerlegeVoll({ id: 'i', threadId: 't', payload: { mimeType: 'multipart/mixed', headers: [], parts: [teil('text/plain', 'Oben'), teil('text/plain', 'Unten')] } });
    expect(v.text).toContain('Oben');
    expect(v.text).toContain('Unten');
  });
  it('Content-Disposition: attachment ist nie inline – auch mit Content-ID; Content-ID ohne Verwendung im HTML auch nicht', () => {
    const v = zerlegeVoll({ id: 'i', threadId: 't', payload: { mimeType: 'multipart/mixed', headers: [], parts: [
      teil('text/html', '<p>Hallo <img src="cid:logo"></p>'),
      { mimeType: 'application/pdf', filename: 'rechnung.pdf', headers: [{ name: 'Content-Disposition', value: 'attachment; filename=rechnung.pdf' }, { name: 'Content-ID', value: '<pdf1>' }], body: { attachmentId: 'P', size: 10 } },
      { mimeType: 'image/png', filename: 'bild.png', headers: [{ name: 'Content-ID', value: '<unbenutzt>' }], body: { attachmentId: 'B', size: 10 } },
      { mimeType: 'image/png', filename: 'logo.png', headers: [{ name: 'Content-Disposition', value: 'inline' }, { name: 'Content-ID', value: '<logo>' }], body: { attachmentId: 'L', size: 10 } },
    ] } });
    const a = Object.fromEntries(v.anhaenge.map((x) => [x.name, x.inline]));
    expect(a).toEqual({ 'rechnung.pdf': false, 'bild.png': false, 'logo.png': true });
  });
});

describe('6 – Weiterleiten nimmt Anhänge mit', () => {
  it('Vorlage nennt die Anhänge, Senden lädt sie und hängt sie an', async () => {
    const { g, p } = aufbau();
    g.hinzufuegen(mail('w', { from: 'Max <m@x.de>', to: 'tiry@gmail.com' }));
    g.holeVoll = async () => ({ id: 'w', threadId: 't-w', labelIds: ['INBOX'], internalDate: '1000', payload: { mimeType: 'multipart/mixed', headers: [{ name: 'From', value: 'Max <m@x.de>' }, { name: 'Subject', value: 'Rechnung' }], parts: [
      { mimeType: 'text/plain', headers: [], body: { data: b64url('Anbei') } },
      { mimeType: 'application/pdf', filename: 'rechnung.pdf', headers: [{ name: 'Content-Disposition', value: 'attachment' }], body: { attachmentId: 'ANH1', size: 5 } },
    ] } });
    const geladen: string[] = [];
    g.anhang = async (mailId: string, anhangId: string) => { geladen.push(`${mailId}/${anhangId}`); return new TextEncoder().encode('%PDF-'); };
    const v = await p.vorlage('w', 'weiter');
    expect(v.mailAnhaenge).toEqual([{ name: 'rechnung.pdf', mime: 'application/pdf', groesse: 5, mailId: 'w', anhangId: 'ANH1' }]);
    await p.senden({ an: ['a@b.de'], betreff: v.betreff, text: v.text, gestaltet: false, mailAnhaenge: v.mailAnhaenge });
    expect(geladen).toEqual(['w/ANH1']);
    expect(g.gesendet[0]).toContain('filename="rechnung.pdf"');
    expect(g.gesendet[0]).toContain(btoa('%PDF-'));
  });
});

describe('7/8 – Rückgängig', () => {
  it('aus dem Papierkorb zurück in den Posteingang → Rückgängig legt sie wieder in den Papierkorb', async () => {
    const { g, p } = aufbau();
    g.hinzufuegen(mail('p', { from: 'a@b.de' }, ['TRASH']));
    await p.aktion(['p'], 'posteingang');
    expect(g.get('p').labelIds).not.toContain('TRASH');
    await p.rueckgaengig();
    expect(g.get('p').labelIds).toContain('TRASH');
    expect(g.get('p').labelIds).not.toContain('INBOX');
  });
  it('Spam leeren → Rückgängig lässt UNREAD und Kategorie stehen', async () => {
    const { g, p } = aufbau();
    g.hinzufuegen(mail('s', { from: 'a@b.de' }, ['SPAM', 'UNREAD', 'CATEGORY_PROMOTIONS']));
    await p.spamLeeren();
    await p.rueckgaengig();
    const l = g.get('s').labelIds;
    expect(l).toContain('SPAM');
    expect(l).not.toContain('TRASH');
    expect(l).toContain('UNREAD');
    expect(l).toContain('CATEGORY_PROMOTIONS');
  });
});

describe('9/13 – Antworten', () => {
  it('Antwort auf eigene gesendete Mail geht an die ursprünglichen Empfänger, nicht an mich', async () => {
    const { g, p } = aufbau();
    g.hinzufuegen(mail('g', { from: 'Tiry <tiry@gmail.com>', to: 'Kunde <k@kunde.de>', cc: 'b@x.de, tiry@gmail.com' }, ['SENT']));
    expect((await p.vorlage('g', 'antworten')).an).toEqual(['Kunde <k@kunde.de>']);
    const alle = await p.vorlage('g', 'allen');
    expect(alle.an).toEqual(['Kunde <k@kunde.de>']);
    expect(alle.cc).toEqual(['b@x.de']);
  });
  it('Allen antworten: doppelte Cc-Adressen und meine eigene Adresse fallen weg', async () => {
    const { g, p } = aufbau();
    g.hinzufuegen(mail('d', { from: 'Max <m@x.de>', to: 'Tiry <tiry@gmail.com>, b@x.de', cc: 'B@X.de, c@y.de, M@x.de' }));
    const v = await p.vorlage('d', 'allen');
    expect(v.an).toEqual(['Max <m@x.de>']);
    expect(v.cc).toEqual(['b@x.de', 'c@y.de']);
  });
});

describe('10–12 – Kleinigkeiten', () => {
  it('10: Handynummer im alt-Text wird maskiert', () => {
    const html = vorlageHtml({ betreff: 'x', text: 'y', vonName: 'Tiry', signatur: { name: 'T', mobil: '0171"><b>x</b>' }, bilder: { anruf: 'cid:a', whatsapp: 'cid:w' } });
    expect(html).not.toContain('"><b>x</b>');
  });
  it('11: benachbarte encoded-words ohne Leerraum, Bytes über Wortgrenzen', () => {
    expect(dekodiereMimeWort('=?UTF-8?Q?M=C3=BC?= =?UTF-8?Q?ller?=')).toBe('Müller');
    expect(dekodiereMimeWort('=?UTF-8?B?TcM=?=\r\n =?UTF-8?B?vA==?=')).toBe('Mü');
    expect(dekodiereMimeWort('Hallo =?UTF-8?Q?M=C3=BCller?= da')).toBe('Hallo Müller da');
  });
  it('12: Farbnamen in url(…) bleiben unverändert', () => {
    const out = dunkelMarkieren('<body><div style="background:url(https://x.de/white/red-black.png) white;color:black">Hi</div></body>');
    expect(out).toContain('url(https://x.de/white/red-black.png)');
  });
});

describe('14 – Handy: kein Doppelversand', { timeout: 30_000 }, () => {
  it('baueMail setzt eine eindeutige Message-ID', () => {
    const a = baueMail({ von: 'Tiry <tiry@gmail.com>', an: ['a@b.de'], betreff: 'x', text: 'y' });
    const b = baueMail({ von: 'Tiry <tiry@gmail.com>', an: ['a@b.de'], betreff: 'x', text: 'y' });
    expect(kopf(a, 'Message-ID')).toMatch(/^<[^<>\s@]+@[^<>\s@]+>$/);
    expect(kopf(a, 'Message-ID')).not.toBe(kopf(b, 'Message-ID'));
  });
  it('Upload bricht nach Annahme ab → Mail ist schon in Gesendet → kein zweiter Versand', async () => {
    const aufrufe: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      aufrufe.push(url);
      if (url.includes('/upload/')) throw new TypeError('Failed to fetch');
      if (url.includes('/messages?')) return new Response(JSON.stringify({ messages: [{ id: 'm1' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      return new Response(JSON.stringify({ id: 'm2' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    const raw = baueMail({ von: 'tiry@gmail.com', an: ['a@b.de'], betreff: 'x', text: 'y' });
    await erzeugeWebGmail(() => 'tok').sendeMail(raw, undefined);
    expect(aufrufe.some((u) => /rfc822msgid/.test(decodeURIComponent(u)))).toBe(true);
    expect(aufrufe.filter((u) => u.endsWith('/messages/send'))).toHaveLength(0);
  });
  it('nicht in Gesendet gefunden → wird über den normalen Weg gesendet', async () => {
    const aufrufe: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      aufrufe.push(url);
      if (url.includes('/upload/')) throw new TypeError('Failed to fetch');
      if (url.includes('/messages?')) return new Response(JSON.stringify({ resultSizeEstimate: 0 }), { status: 200, headers: { 'content-type': 'application/json' } });
      return new Response(JSON.stringify({ id: 'm2' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    const raw = baueMail({ von: 'tiry@gmail.com', an: ['a@b.de'], betreff: 'x', text: 'y' });
    await erzeugeWebGmail(() => 'tok').sendeMail(raw, undefined);
    expect(aufrufe.filter((u) => u.endsWith('/messages/send'))).toHaveLength(1);
  });
});
