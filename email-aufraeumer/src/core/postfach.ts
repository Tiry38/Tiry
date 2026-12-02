// Tiry's Mails: das eigene Postfach – Ordner, Liste, Lesen, Schreiben, Aktionen.
// Gelöscht wird auch hier nie endgültig: „Löschen“ = Papierkorb (Gmail leert ihn nach 30 Tagen).
import type { GmailPort } from './gmail';
import type { Kategorie, Mail } from './types';
import { parseAdresse, parseAdressListe, dekodiereMimeWort, zerlegeAdressText, formatAdresse } from './headers';
import { zerlegeVoll, baueMail, betreffMit, type VolleMail, type Anhang } from './mime';
import { vorlageHtml, signaturText, BILD_CID, grussText, schonGegruesst } from './vorlage';
import { trenneZitat, htmlZuText, textAufraeumen, zitatDatum } from './zitat';

/** Text-Fassung: eigener Text, Gruß, Signatur – erst DANACH das Zitat (wie in jedem guten Mailprogramm). */
export function textFassung(text: string, signatur?: Partial<Signatur>): string {
  const { eigen, zitat } = trenneZitat(text);
  return eigen + (schonGegruesst(eigen) ? '' : `\n\n${grussText(signatur?.name)}`) + signaturText(signatur) + (zitat ? `\n\n${zitat}` : '');
}
import type { Signatur } from './types';

export interface Ordner { id: string; name: string; art: 'system' | 'firma' | 'sorte' | 'eigen'; ungelesen?: number }
export interface Zeile {
  id: string; threadId: string; von: string; vonAdresse: string; betreff: string; vorschau: string; datum: number;
  ungelesen: boolean; stern: boolean; anhang: boolean; kategorie: Kategorie | null; labelIds: string[];
}
export interface Lesen extends VolleMail { von: string; vonAdresse: string; an: string; cc: string; betreff: string; kategorie: Kategorie | null; warnung: string | null }
export type PostAktion = 'archiv' | 'papierkorb' | 'stern' | 'sternWeg' | 'gelesen' | 'ungelesen' | 'posteingang' | { ordner: string };

const SYSTEM: Ordner[] = [
  { id: 'INBOX', name: 'Posteingang', art: 'system' },
  { id: 'STARRED', name: 'Mit Stern', art: 'system' },
  { id: 'SENT', name: 'Gesendet', art: 'system' },
  { id: 'DRAFT', name: 'Entwürfe', art: 'system' },
  { id: 'ALLE', name: 'Alle Mails', art: 'system' },
  { id: 'SPAM', name: 'Spam', art: 'system' },
  { id: 'TRASH', name: 'Papierkorb', art: 'system' },
];

/** Google meldet „nicht gefunden“ (Ordner/Mail gibt es schon nicht mehr) – dann einfach überspringen. */
const nichtGefunden = (e: any) => (e?.code ?? e?.status ?? e?.response?.status) === 404 || /not found/i.test(String(e?.message));

/**
 * Empfänger aus der Oberfläche: dort wird eingetippter Text stur an Kommas zerlegt („"Mustermann“ + „Max" <max@kunde.de>“).
 * Darum erst wieder zusammensetzen und dann richtig zerlegen (Kommas in Anführungszeichen gehören zum Namen).
 */
const empfaenger = (l?: string[]) => zerlegeAdressText((l ?? []).join(', '));
/** Header-Wert → Einträge fürs Schreibfenster („Name <adresse>“, Namen mit Komma in Anführungszeichen, encoded-words lesbar). */
const fuerFeld = (wert?: string) => zerlegeAdressText(wert).map((x) => { const a = parseAdresse(x); return a.adresse.includes('@') ? formatAdresse(a.name, a.adresse) : x; });
/** Anhang einer vorhandenen Mail, der beim Weiterleiten mitgeht (wird erst beim Senden geladen). */
export interface MailAnhang { name: string; mime: string; groesse: number; mailId: string; anhangId: string }

/** Bilder der gestalteten Mail. persoenlich = auf dem Gerät erzeugt (Kopfbild mit Name/Datum, Name als Leuchtschrift). */
export interface MailBildBytes { kopf: Uint8Array; logo: Uint8Array; anruf?: Uint8Array; whatsapp?: Uint8Array; karte?: Uint8Array; persoenlich?: boolean }

/** Gmail-Ausschnitte kommen HTML-maskiert (z. B. Tiry&#39;s) – für die Anzeige zurückwandeln. */
export function entmaskiere(t: string): string {
  const n: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (g, e: string) => {
    if (e[0] === '#') { const c = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(c) ? String.fromCodePoint(c) : g; }
    return n[e.toLowerCase()] ?? g;
  });
}

export class Postfach {
  private cache = new Map<string, { mail: Mail; zeit: number }>();
  /** Vollständige Mails (vorgeladen), damit das Öffnen sofort geht. */
  private volle = new Map<string, { roh: any; zeit: number }>();
  private laeuft = new Map<string, Promise<any>>();
  private labelNamen = new Map<string, string>();
  /** Letzte Aktion für „Rückgängig“: Mail-IDs mit ihren Labels vorher. */
  private letzte: Array<{ id: string; vorher: string[]; groesse?: number; nurZurueck?: boolean }> = [];
  /** Wird mit der Größe aufgerufen, wenn Mails in den Papierkorb gehen (negativ beim Zurückholen) – für „Platz frei gemacht“. */
  platz: (bytes: number) => void = () => {};

  /** kategorieVon: am PC aus dem Verlauf (Datenbank), in der Handy-App aus den Gmail-Labels „Aufräumer/…“. */
  constructor(private gmail: GmailPort, private kategorieVon: (id: string, labelIds: string[]) => Kategorie | null, private eigeneAdresse: () => string) {}

  async ordner(): Promise<Ordner[]> {
    const labels = await this.gmail.labels();
    this.labelNamen.clear();
    for (const l of labels) this.labelNamen.set(l.id, l.name);
    // Eigene Labels haben IDs wie „Label_123“, System-Labels sind GROSSBUCHSTABEN (INBOX, CATEGORY_…)
    const eigen = labels.filter((l) => (l.id.startsWith('Label_') || !/^[A-Z_]+$/.test(l.id)) && l.name !== 'Aufräumer');
    const sorten = eigen.filter((l) => l.name.startsWith('Aufräumer/')).map((l) => ({ id: l.id, name: l.name.slice('Aufräumer/'.length), art: 'sorte' as const }));
    const rest = eigen.filter((l) => !l.name.startsWith('Aufräumer/')).map((l) => ({ id: l.id, name: l.name, art: 'firma' as const }));
    let ungelesen = 0;
    // gezählt wird genau das, was die Liste zeigt: ungelesene Mails im Posteingang
    try { const r = await this.gmail.listeOrdner('INBOX', 'is:unread', undefined, 500); ungelesen = r.nextPageToken ? Math.max(r.ids.length, r.geschaetzt ?? 0) : r.ids.length; }
    catch { try { ungelesen = (await this.gmail.labelInfo('INBOX')).ungelesen; } catch { /* egal */ } }
    const sys = SYSTEM.map((o) => (o.id === 'INBOX' ? { ...o, ungelesen } : o));
    return [...sys, ...rest.sort((a, b) => a.name.localeCompare(b.name, 'de')), ...sorten.sort((a, b) => a.name.localeCompare(b.name, 'de'))];
  }

  private zeile(m: Mail): Zeile {
    const von = parseAdresse(m.headers['from']);
    const k = this.kategorieVon(m.id, m.labelIds);
    return {
      id: m.id, threadId: m.threadId, von: von.name || von.adresse, vonAdresse: von.adresse, betreff: dekodiereMimeWort(m.headers['subject'] ?? ''),
      vorschau: entmaskiere(m.snippet ?? ''), datum: m.internalDate, ungelesen: m.labelIds.includes('UNREAD'), stern: m.labelIds.includes('STARRED'),
      anhang: /multipart\/mixed/i.test(m.headers['content-type'] ?? ''), kategorie: k, labelIds: m.labelIds,
    };
  }


  /** Eine Seite eines Ordners (neueste zuerst). Metadaten werden 2 Minuten zwischengespeichert. */
  async liste(ordnerId: string, suche = '', pageToken?: string, max = 50): Promise<{ zeilen: Zeile[]; weiter?: string; gesamt?: number }> {
    // Suchen gilt für den gewählten Ordner (Tirys Wunsch). Nur in „Alle Mails“ wird das ganze Postfach durchsucht
    // (auch Spam und Papierkorb).
    const label = ordnerId === 'ALLE' ? null : ordnerId;
    const q = suche && ordnerId === 'ALLE' ? `${suche} in:anywhere` : suche;
    const r = await this.gmail.listeOrdner(label, q, pageToken, max);
    const jetzt = Date.now();
    const fehlt = r.ids.filter((id) => { const c = this.cache.get(id); return !c || jetzt - c.zeit > 120_000; });
    if (fehlt.length) for (const m of await this.gmail.holeMetadaten(fehlt)) this.cache.set(m.id, { mail: m, zeit: jetzt });
    if (this.cache.size > 3000) for (const k of [...this.cache.keys()].slice(0, 1000)) this.cache.delete(k);
    let zeilen = r.ids.map((id) => this.cache.get(id)?.mail).filter((m): m is Mail => !!m).map((m) => this.zeile(m));
    // Abgleich-Entwürfe des Programms (PC ⇄ Handy) sind keine Mails – nirgends zeigen (auch nicht in Suchtreffern)
    zeilen = zeilen.filter((z) => !(z.labelIds.includes('DRAFT') && z.betreff.startsWith("Tiry's Mails · ")));
    return { zeilen, weiter: r.nextPageToken, gesamt: r.geschaetzt };
  }

  /** Eine ganze Mail holen – aus dem Vorrat, wenn schon vorgeladen (höchstens 10 Min. alt). */
  private holeVoll(id: string): Promise<any> {
    const v = this.volle.get(id);
    if (v && Date.now() - v.zeit < 600_000) return Promise.resolve(v.roh);
    const l = this.laeuft.get(id); if (l) return l;
    const p = this.gmail.holeVoll(id).then((roh) => {
      this.volle.set(id, { roh, zeit: Date.now() });
      if (this.volle.size > 150) for (const k of [...this.volle.keys()].slice(0, 50)) this.volle.delete(k);
      return roh;
    }).finally(() => this.laeuft.delete(id));
    this.laeuft.set(id, p);
    return p;
  }

  /** Mails im Hintergrund vorladen (die oberen der Liste, die unter dem Mauszeiger/Finger) – Fehler sind egal. */
  async vorladen(ids: string[]): Promise<void> {
    const offen = ids.filter((id) => !this.volle.has(id)).slice(0, 12);
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(3, offen.length) }, async () => {
      while (i < offen.length) { const id = offen[i++]; try { await this.holeVoll(id); } catch { /* egal */ } }
    }));
  }

  /** Ganze Mail öffnen; ungelesene werden als gelesen markiert (im Hintergrund – das Öffnen wartet nicht darauf). */
  async lesen(id: string): Promise<Lesen> {
    const roh = await this.holeVoll(id);
    const v = zerlegeVoll(roh);
    if (v.labelIds.includes('UNREAD')) {
      void this.gmail.modify(id, [], ['UNREAD']).catch(() => {});
      v.labelIds = v.labelIds.filter((l) => l !== 'UNREAD');
      roh.labelIds = (roh.labelIds ?? []).filter((l: string) => l !== 'UNREAD');
      const c = this.cache.get(id); if (c) c.mail.labelIds = c.mail.labelIds.filter((l) => l !== 'UNREAD');
    }
    const von = parseAdresse(v.headers['from']);
    const kategorie = this.kategorieVon(id, v.labelIds);
    const warnung = kategorie === 'phishing' ? 'Achtung: Diese Mail sieht nach Betrug aus. Klick keine Links an und gib keine Daten ein.'
      : kategorie === 'spam' ? 'Diese Mail ist wahrscheinlich Spam.' : null;
    return { ...v, von: von.name || von.adresse, vonAdresse: von.adresse, an: v.headers['to'] ?? '', cc: v.headers['cc'] ?? '', betreff: dekodiereMimeWort(v.headers['subject'] ?? ''), kategorie, warnung };
  }

  async anhang(mailId: string, a: Pick<Anhang, 'anhangId'>): Promise<Uint8Array> { return this.gmail.anhang(mailId, a.anhangId); }

  /** Vorlage für Antworten/Weiterleiten. */
  // ---------------- Entwürfe ----------------
  /** Entwurf speichern – ein echter Gmail-Entwurf (auch am Handy und in Gmail sichtbar). Nur der Text, gestaltet wird beim Senden. */
  async entwurfSpeichern(e: { an?: string[]; cc?: string[]; betreff?: string; text?: string; threadId?: string; inReplyTo?: string; references?: string; entwurfId?: string | null }): Promise<string | null> {
    if (!this.gmail.entwurfSchreiben) return null;
    const raw = baueMail({ von: this.eigeneAdresse(), an: empfaenger(e.an), cc: empfaenger(e.cc), betreff: e.betreff ?? '', text: e.text ?? '', inReplyTo: e.inReplyTo, references: e.references });
    return this.gmail.entwurfSchreiben(raw, e.entwurfId ?? null, e.threadId);
  }
  async entwurfLoeschen(entwurfId: string) { await this.gmail.entwurfEntfernen?.(entwurfId); }
  /** Entwurf aus dem Ordner „Entwürfe“ zum Weiterschreiben öffnen. */
  async entwurfOeffnen(messageId: string) {
    const [entwurfId, roh] = await Promise.all([this.gmail.entwurfZuNachricht?.(messageId) ?? null, this.gmail.holeVoll(messageId)]);
    const v = zerlegeVoll(roh);
    return { entwurfId, an: fuerFeld(v.headers['to']), cc: fuerFeld(v.headers['cc']), betreff: dekodiereMimeWort(v.headers['subject'] ?? ''), text: v.text ?? '',
      threadId: roh.threadId, inReplyTo: v.headers['in-reply-to'], references: v.headers['references'] };
  }

  async vorlage(id: string, art: 'antworten' | 'allen' | 'weiter') {
    const m = await this.lesen(id);
    // eigene Adresse ohne Namen („Tiry <tiry@gmail.com>“ → „tiry@gmail.com“)
    const ich = parseAdresse(this.eigeneAdresse()).adresse;
    // Ursprungsmail als lesbarer Text (HTML-Mails werden sauber umgewandelt, nicht nur Tags entfernt)
    const ursprung = textAufraeumen(m.text?.trim() ? m.text : htmlZuText(m.html ?? ''));
    const absender = m.von && m.von !== m.vonAdresse ? `${m.von} <${m.vonAdresse}>` : m.vonAdresse;
    const zitat = `Am ${zitatDatum(m.datum)} schrieb ${absender}:\n` + ursprung.split('\n').map((z) => (z ? `> ${z}` : '>')).join('\n');
    // Eigene (gesendete) Mail: Antwort geht an die ursprünglichen Empfänger – nicht an mich selbst
    const eigene = !!ich && parseAdresse(m.headers['from']).adresse === ich;
    const antwortAn = eigene ? m.an : (m.headers['reply-to'] || m.headers['from'] || '');
    let an: string[] = [], cc: string[] = [];
    if (art === 'antworten' || art === 'allen') an = fuerFeld(antwortAn);
    if (art === 'allen') {
      // doppelte Adressen nur einmal, ich selbst und die Empfänger aus „An“ nicht nochmal in Cc
      const schon = new Set([ich, ...parseAdressListe(antwortAn).map((x) => x.adresse)]);
      for (const x of eigene ? parseAdressListe(m.cc) : [...parseAdressListe(m.an), ...parseAdressListe(m.cc)]) {
        if (schon.has(x.adresse)) continue;
        schon.add(x.adresse);
        cc.push(formatAdresse(x.name, x.adresse));
      }
    }
    // Weiterleiten: echte Anhänge gehen mit (Bilder, die das HTML nur selbst zeigt, nicht – die Weiterleitung ist Text)
    const mailAnhaenge: MailAnhang[] = art === 'weiter'
      ? m.anhaenge.filter((a) => a.anhangId && !a.inline).map((a) => ({ name: a.name, mime: a.mime, groesse: a.groesse, mailId: id, anhangId: a.anhangId }))
      : [];
    return {
      an, cc, mailAnhaenge, betreff: betreffMit(art === 'weiter' ? 'Fwd' : 'Re', m.betreff),
      text: art === 'weiter'
        ? `\n\n---------- Weitergeleitete Nachricht ----------\nVon: ${absender}\nDatum: ${zitatDatum(m.datum)}\nBetreff: ${m.betreff}${m.an ? `\nAn: ${m.an}` : ''}\n\n${ursprung}`
        : `\n\n${zitat}`,
      threadId: art === 'weiter' ? undefined : m.threadId,
      inReplyTo: art === 'weiter' ? undefined : m.headers['message-id'],
      references: art === 'weiter' ? undefined : [m.headers['references'], m.headers['message-id']].filter(Boolean).join(' '),
    };
  }

  async senden(e: { an: string[]; cc?: string[]; bcc?: string[]; betreff: string; text: string; threadId?: string; inReplyTo?: string; references?: string;
    anhaenge?: Array<{ name: string; mime: string; daten: Uint8Array }>; links?: Array<{ name: string; groesse: number; link: string }>; gestaltet?: boolean; vonName?: string; signatur?: Partial<Signatur>; bilder?: MailBildBytes;
    /** Anhänge einer vorhandenen Mail (Weiterleiten) – werden hier bei Google geladen. */
    mailAnhaenge?: MailAnhang[] }) {
    const an = empfaenger(e.an), cc = empfaenger(e.cc), bcc = empfaenger(e.bcc);
    if (!an.length) throw new Error('Bitte mindestens einen Empfänger eintragen.');
    for (const x of [...an, ...cc, ...bcc]) if (!/@[^@\s>]+\.[^@\s>]+/.test(parseAdresse(x).adresse)) throw new Error(`„${x}“ ist keine gültige Adresse.`);
    if (e.mailAnhaenge?.length) {
      const geladen = [];
      for (const a of e.mailAnhaenge) geladen.push({ name: a.name, mime: a.mime, daten: await this.gmail.anhang(a.mailId, a.anhangId) });
      e = { ...e, anhaenge: [...(e.anhaenge ?? []), ...geladen] };
    }
    const b = e.bilder;
    const ein = b ? { kopf: `cid:${BILD_CID.kopf}`, logo: `cid:${BILD_CID.logo}`, anruf: b.anruf ? `cid:${BILD_CID.anruf}` : undefined, whatsapp: b.whatsapp ? `cid:${BILD_CID.whatsapp}` : undefined, karte: b.karte ? `cid:${BILD_CID.karte}` : undefined } : undefined;
    const html = e.gestaltet === false ? undefined : vorlageHtml({ betreff: e.betreff, text: e.text, vonName: e.vonName ?? 'Tiry', links: e.links, signatur: e.signatur, bilder: ein, kopfMitText: !!b?.persoenlich, nameImBild: false,
      anhaenge: e.anhaenge?.map((a) => ({ name: a.name, groesse: a.daten.length })) });
    const raw = baueMail({ von: this.eigeneAdresse(), an, cc, bcc, betreff: e.betreff, text: textFassung(e.text, e.signatur), inReplyTo: e.inReplyTo, references: e.references, anhaenge: e.anhaenge, html,
      bilder: html && b ? [{ cid: BILD_CID.kopf, mime: 'image/jpeg', name: 'kopf.jpg', daten: b.kopf }, { cid: BILD_CID.logo, mime: 'image/jpeg', name: 'signatur.jpg', daten: b.logo },
        ...(b.anruf ? [{ cid: BILD_CID.anruf, mime: 'image/png', name: 'anrufen.png', daten: b.anruf }] : []), ...(b.whatsapp ? [{ cid: BILD_CID.whatsapp, mime: 'image/png', name: 'whatsapp.png', daten: b.whatsapp }] : []), ...(b.karte ? [{ cid: BILD_CID.karte, mime: 'image/png', name: 'kontakt-daten.png', daten: b.karte }] : [])] : undefined });
    await this.gmail.sendeMail(raw, e.threadId);
  }

  /** Aktionen auf eine oder mehrere Mails; merkt sich den Zustand vorher für „Rückgängig“. */
  /** Wird nach jeder erfolgreichen Aktion gerufen (Ordner-Gedächtnis lernt daraus). */
  nachAktion?: (vorher: Mail[], a: PostAktion) => void;

  async aktion(ids: string[], a: PostAktion): Promise<void> {
    // Zustand vorher aus dem Zwischenspeicher (spart eine Abfrage) – nur was fehlt, wird geholt
    const bekannt = ids.map((id) => this.cache.get(id)?.mail).filter((m): m is Mail => !!m);
    const fehlt = ids.filter((id) => !this.cache.has(id));
    const vorher = [...bekannt.map((m) => structuredClone(m)), ...(fehlt.length ? await this.gmail.holeMetadaten(fehlt) : [])];
    this.letzte = vorher.map((m) => ({ id: m.id, vorher: [...m.labelIds], groesse: m.sizeEstimate ?? 0 }));
    if (a === 'papierkorb') this.platz(vorher.filter((m) => !m.labelIds.includes('TRASH')).reduce((s, m) => s + (m.sizeEstimate ?? 0), 0));
    // ab 10 Mails: ein Sammelauftrag statt vieler Einzelaufträge (spart Google-Kontingent und geht schneller)
    const sammel: Record<string, [string[], string[]]> = { archiv: [[], ['INBOX']], stern: [['STARRED'], []], sternWeg: [[], ['STARRED']], gelesen: [[], ['UNREAD']], ungelesen: [['UNREAD'], []] };
    const plan = typeof a === 'object' ? [[a.ordner], ['INBOX']] as [string[], string[]] : sammel[a as string];
    if (vorher.length >= 10 && plan) {
      await this.gmail.batchModify(vorher.map((m) => m.id), plan[0], plan[1]);
      for (const m of vorher) { this.cache.delete(m.id); this.volle.delete(m.id); }
      try { this.nachAktion?.(vorher, a); } catch { /* Lernen darf nie die Aktion stören */ }
      return;
    }
    // sonst einzeln, aber höchstens 4 gleichzeitig
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(4, vorher.length) }, async () => { while (i < vorher.length) { const m = vorher[i++];
      if (a === 'papierkorb') await this.gmail.trash(m.id);
      else if (a === 'archiv') await this.gmail.modify(m.id, [], ['INBOX']);
      else if (a === 'posteingang') { if (m.labelIds.includes('TRASH')) await this.gmail.untrash(m.id); await this.gmail.modify(m.id, ['INBOX'], ['SPAM']); }
      else if (a === 'stern') await this.gmail.modify(m.id, ['STARRED'], []);
      else if (a === 'sternWeg') await this.gmail.modify(m.id, [], ['STARRED']);
      else if (a === 'gelesen') await this.gmail.modify(m.id, [], ['UNREAD']);
      else if (a === 'ungelesen') await this.gmail.modify(m.id, ['UNREAD'], []);
      else await this.gmail.modify(m.id, [a.ordner], ['INBOX']);
      this.cache.delete(m.id); this.volle.delete(m.id);
    } }));
    try { this.nachAktion?.(vorher, a); } catch { /* Lernen darf nie die Aktion stören */ }
  }

  /** Letzte Aktion zurücknehmen – Labels exakt wie vorher. */
  async rueckgaengig(): Promise<number> {
    let n = 0;
    for (const { id, vorher, groesse, nurZurueck } of this.letzte) {
      let [ist] = await this.gmail.holeMetadaten([id]);
      if (!ist) continue;
      if (ist.labelIds.includes('TRASH') && !vorher.includes('TRASH')) { await this.gmail.untrash(id); this.platz(-(groesse ?? 0)); [ist] = await this.gmail.holeMetadaten([id]); }
      // vorher im Papierkorb (z. B. „zurück in den Posteingang“ aus dem Papierkorb) → wieder hinein
      else if (!ist.labelIds.includes('TRASH') && vorher.includes('TRASH')) { await this.gmail.trash(id); [ist] = await this.gmail.holeMetadaten([id]); if (!ist) continue; }
      // Spam leeren: die Labels vorher sind nicht bekannt – nur zurücklegen, nichts wegnehmen (UNREAD, Kategorie bleiben)
      if (nurZurueck) {
        const add = vorher.filter((l) => !ist.labelIds.includes(l) && l !== 'TRASH');
        if (add.length) await this.gmail.modify(id, add, []);
        this.cache.delete(id); n++;
        continue;
      }
      const add = vorher.filter((l) => !ist.labelIds.includes(l) && l !== 'TRASH');
      const rem = ist.labelIds.filter((l) => !vorher.includes(l) && l !== 'TRASH' && l !== 'STARRED'); // Stern setzt nur Tiry – bleibt
      if (add.length || rem.length) await this.gmail.modify(id, add, rem);
      this.cache.delete(id); n++;
    }
    this.letzte = [];
    return n;
  }

  /** Ganzen Spam-Ordner in den Papierkorb legen (Mails mit Stern bleiben). „Rückgängig“ legt alles zurück in den Spam. */
  /**
   * Papierkorb endgültig leeren (lässt sich NICHT rückgängig machen – die Oberfläche fragt vorher).
   * Mails mit Stern bleiben liegen. Fehlt die Erlaubnis, kommt eine verständliche Meldung statt „Insufficient Permission“.
   */
  async papierkorbLeeren(): Promise<number> {
    if (!this.gmail.batchDelete) throw new Error('Papierkorb leeren geht hier nicht.');
    const ids = await this.alleIds('TRASH', '-is:starred');
    if (!ids.length) return 0;
    try { await this.gmail.batchDelete(ids); }
    catch (e) {
      if (/insufficient|permission|scope|403/i.test((e as Error).message)) {
        throw new Error('Zum endgültigen Löschen braucht das Programm einmal eine neue Anmeldung bei Google (Erlaubnis „Mails endgültig löschen“). Einstellungen → Konto → „Neu anmelden“.');
      }
      throw e;
    }
    for (const id of ids) { this.cache.delete(id); this.volle.delete(id); }
    this.letzte = [];
    return ids.length;
  }

  async spamLeeren(fortschritt: (erledigt: number, gesamt: number) => void = () => {}): Promise<number> {
    const ids = await this.alleIds('SPAM', '-is:starred');
    let i = 0, fertig = 0;
    await Promise.all(Array.from({ length: Math.min(4, ids.length) }, async () => {
      while (i < ids.length) {
        const id = ids[i++];
        try { await this.gmail.trash(id); } catch (e) { if (!nichtGefunden(e)) throw e; }
        this.cache.delete(id); this.volle.delete(id);
        fertig++; if (fertig % 10 === 0 || fertig === ids.length) fortschritt(fertig, ids.length);
      }
    }));
    this.letzte = ids.map((id) => ({ id, vorher: ['SPAM'], groesse: 0, nurZurueck: true }));
    return ids.length;
  }

  /** Wie viele Mails liegen in einem Ordner (für die Rückfrage vor dem Löschen)? */
  async ordnerInhalt(id: string): Promise<{ name: string; gesamt: number; stern: number; fehlt?: boolean }> {
    if (!this.labelNamen.size) await this.ordner();
    const name = this.labelNamen.get(id) ?? id;
    try {
      const stern = (await this.alleIds(id, 'is:starred')).length;
      return { name, gesamt: (await this.gmail.labelInfo(id)).gesamt, stern };
    } catch (e) { if (nichtGefunden(e)) return { name, gesamt: 0, stern: 0, fehlt: true }; throw e; }
  }

  /** Alles in einem Ordner als gelesen markieren. Gibt die IDs zurück (für Rückgängig). */
  async alleGelesen(labelId: string): Promise<string[]> {
    const ids = await this.alleIds(labelId, 'is:unread');
    for (let i = 0; i < ids.length; i += 1000) await this.gmail.batchModify(ids.slice(i, i + 1000), [], ['UNREAD']);
    for (const id of ids) { const c = this.cache.get(id); if (c) c.mail.labelIds = c.mail.labelIds.filter((l) => l !== 'UNREAD'); }
    return ids;
  }
  async wiederUngelesen(ids: string[]) {
    for (let i = 0; i < ids.length; i += 1000) await this.gmail.batchModify(ids.slice(i, i + 1000), ['UNREAD'], []);
    for (const id of ids) { const c = this.cache.get(id); if (c && !c.mail.labelIds.includes('UNREAD')) c.mail.labelIds.push('UNREAD'); }
  }

  private async alleIds(labelId: string, q = ''): Promise<string[]> {
    const ids: string[] = []; let token: string | undefined;
    try {
      do { const r = await this.gmail.listeOrdner(labelId, q, token, 500); ids.push(...r.ids); token = r.nextPageToken; } while (token);
    } catch (e) { if (!nichtGefunden(e)) throw e; }
    return [...new Set(ids)];
  }

  /**
   * Ordner löschen samt Inhalt: alle Mails in den Papierkorb (Gmail löscht erst nach 30 Tagen – bis dahin zurückholbar),
   * danach den Ordner selbst. Mails mit Stern bleiben unberührt (Sicherheitsregel). Nur eigene/Firmen-Ordner, nie System-Ordner.
   */
  async ordnerLoeschen(id: string, fortschritt: (erledigt: number, gesamt: number) => void = () => {}): Promise<{ name: string; papierkorb: string[]; stern: number; bytes?: number }> {
    if (/^[A-Z_]+$/.test(id)) throw new Error('System-Ordner (Posteingang, Gesendet …) kann man nicht löschen.');
    if (!this.labelNamen.size) await this.ordner();
    const name = this.labelNamen.get(id) ?? id;
    const ids = await this.alleIds(id, '-is:starred');
    const stern = (await this.alleIds(id, 'is:starred')).length;
    let bytes = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const teil = ids.slice(i, i + 100);
      for (const m of await this.gmail.holeMetadaten(teil)) bytes += m.sizeEstimate ?? 0; // für „Platz frei gemacht“
      for (let k = 0; k < teil.length; k++) { try { await this.gmail.trash(teil[k]); } catch (e) { if (!nichtGefunden(e)) throw e; } this.cache.delete(teil[k]); if ((i + k) % 10 === 9 || i + k === ids.length - 1) fortschritt(i + k + 1, ids.length); }
    }
    this.platz(bytes);
    if (this.gmail.labelLoeschen) { try { await this.gmail.labelLoeschen(id); } catch (e) { if (!nichtGefunden(e)) throw e; } }
    return { name, papierkorb: ids, stern, bytes };
  }

  /** Gelöschten Ordner zurückholen: Ordner neu anlegen, Mails aus dem Papierkorb holen und wieder hineinlegen. */
  async ordnerWiederherstellen(name: string, ids: string[]): Promise<number> {
    let id: string;
    try { id = await this.gmail.labelAnlegen(name); } catch { id = (await this.gmail.labels()).find((l) => l.name === name)?.id ?? ''; }
    let n = 0;
    for (const m of ids) { try { await this.gmail.untrash(m); if (id) await this.gmail.modify(m, [id], []); n++; } catch { /* endgültig weg */ } }
    return n;
  }

  /** Neuen eigenen Ordner anlegen. */
  async ordnerAnlegen(name: string): Promise<string> {
    const sauber = name.trim().replace(/[\\]/g, ' ');
    if (!sauber) throw new Error('Name fehlt.');
    return this.gmail.labelAnlegen(sauber);
  }
}
