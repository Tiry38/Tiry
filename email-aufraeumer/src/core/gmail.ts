// Gmail-Anbindung: schmale Schnittstelle (GmailPort) + Umsetzung mit googleapis,
// exponentiellem Backoff bei 429/5xx und Quoten-Zähler.
import type { Mail } from './types';

export class HistoryZuAlt extends Error { constructor() { super('historyId zu alt (404)'); } }

export interface FilterKriterien { from?: string; query?: string; negatedQuery?: string }
export interface FilterAktion { addLabelIds?: string[]; removeLabelIds?: string[] }

export interface GmailPort {
  profil(): Promise<{ email: string; historyId: string }>;
  liste(q: string, pageToken?: string, max?: number): Promise<{ ids: string[]; nextPageToken?: string }>;
  holeMetadaten(ids: string[]): Promise<Mail[]>;
  /** neueIds = neu angekommene Mails; geaendert = irgendetwas im Postfach hat sich geändert (gelesen, verschoben, gelöscht …). */
  history(startHistoryId: string, pageToken?: string): Promise<{ neueIds: string[]; historyId: string; nextPageToken?: string; geaendert?: boolean }>;
  modify(id: string, add: string[], remove: string[]): Promise<void>;
  batchModify(ids: string[], add: string[], remove: string[]): Promise<void>;
  /** Endgültig löschen (nur für „Papierkorb leeren“, braucht die Erlaubnis https://mail.google.com/). */
  batchDelete?(ids: string[]): Promise<void>;
  trash(id: string): Promise<void>;
  untrash(id: string): Promise<void>;
  labels(): Promise<Array<{ id: string; name: string }>>;
  labelAnlegen(name: string): Promise<string>;
  /** Ordner (Label) entfernen – die Mails selbst bleiben dabei erhalten. */
  labelLoeschen?(id: string): Promise<void>;
  filterListe(): Promise<Array<{ id: string; criteria: FilterKriterien; action: FilterAktion }>>;
  filterAnlegen(criteria: FilterKriterien, action: FilterAktion): Promise<string>;
  filterLoeschen(id: string): Promise<void>;
  /** Verschickt eine komplette RFC-822-Nachricht (Abmelden per mailto, Tirys eigene Mails). */
  sendeMail(raw: string, threadId?: string): Promise<void>;
  /** Postfach: Mails eines Ordners (Label) und/oder einer Suche, neueste zuerst. */
  listeOrdner(labelId: string | null, q: string, pageToken?: string, max?: number): Promise<{ ids: string[]; nextPageToken?: string; geschaetzt?: number }>;
  /** Ganze Mail (format: full) – roh, zerlegt wird in mime.ts. */
  holeVoll(id: string): Promise<any>;
  /** Anhang als Bytes. */
  anhang(mailId: string, anhangId: string): Promise<Uint8Array>;
  /** Ungelesene im Posteingang etc. */
  labelInfo(id: string): Promise<{ ungelesen: number; gesamt: number }>;
  /** Aufräumer-Stand als ein Gmail-Entwurf (PC schreibt, Handy liest). Liefert die Entwurfs-ID. */
  standSpeichern?(raw: string, draftId: string | null): Promise<string>;
  /** Mail-Entwurf (in Gmail unter „Entwürfe“) anlegen oder ersetzen – gibt die Entwurfs-ID zurück */
  entwurfSchreiben?(raw: string, draftId: string | null, threadId?: string): Promise<string>;
  /** Entwurf löschen (nicht gefunden = schon weg, kein Fehler) */
  entwurfEntfernen?(draftId: string): Promise<void>;
  /** Entwurfs-ID zur Nachricht im Ordner „Entwürfe“ */
  entwurfZuNachricht?(messageId: string): Promise<string | null>;
  /** Text des Stand-Entwurfs (oder null). */
  standText?(betreff: string): Promise<string | null>;
  /** Bis wann Google uns gerade bremst (Zeitpunkt in ms, 0 = keine Bremse). */
  bremseBis?(): number;
  /** Derselbe Zugang mit Vorrang (für Klicks in der Oberfläche) – überholt die Hintergrund-Arbeit. */
  vorrang?: GmailPort;
  /** Inhalt der Datei „daten.json“ im Entwurf mit diesem Betreff (Abgleich PC ⇄ Handy). */
  entwurfDatei?(betreff: string): Promise<string | null>;
}

export const METADATEN_HEADER = [
  'From', 'To', 'Cc', 'Bcc', 'Subject', 'Date', 'Reply-To', 'List-Unsubscribe', 'List-Unsubscribe-Post', 'Precedence',
  'Authentication-Results', 'List-Id',
  // Spuren von Massenversand-Diensten (getarnte Werbung ohne Abmelde-Header erkennen)
  'Feedback-ID', 'X-CSA-Complaints', 'X-Mailer', 'X-Campaign', 'X-Mailgun-Tag', 'X-SG-EID', 'X-MC-User', 'X-Mailjet-Campaign', 'List-Help',
];

/** Quoten-Einheiten laut Gmail-API-Doku (pro Methode). */
export const QUOTE: Record<string, number> = {
  getProfile: 1, 'messages.list': 5, 'messages.get': 5, 'history.list': 2, 'messages.modify': 5, 'messages.batchModify': 50, 'messages.batchDelete': 50,
  'messages.trash': 5, 'messages.untrash': 5, 'labels.list': 1, 'labels.create': 5, 'filters.list': 1, 'filters.create': 5,
  'filters.delete': 5, 'drafts.create': 10, 'drafts.update': 15, 'drafts.list': 5, 'drafts.get': 5, 'messages.send': 100, 'messages.attachments.get': 5, 'labels.get': 1, 'labels.delete': 5, 'drafts.delete': 10,
};

export function wiederholbar(err: any): boolean {
  const status = err?.code ?? err?.status ?? err?.response?.status;
  if (status === 429 || (typeof status === 'number' && status >= 500)) return true;
  if (status === 403) {
    const reason = err?.errors?.[0]?.reason ?? err?.response?.data?.error?.errors?.[0]?.reason;
    return reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded';
  }
  return ['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'ENOTFOUND'].includes(err?.code);
}

/** Wartezeit, die Google selbst vorgibt (Retry-After-Header), in ms. */
export function retryAfterMs(err: any): number | null {
  const h = err?.response?.headers;
  const v = h?.get?.('retry-after') ?? h?.['retry-after'];
  if (v == null) return null;
  const sek = Number(v);
  if (Number.isFinite(sek)) return sek * 1000;
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? Math.max(0, t - Date.now()) : null;
}

export async function mitBackoff<T>(fn: () => Promise<T>, opt: { versuche?: number; basisMs?: number; warte?: (ms: number) => Promise<void>; log?: (s: string) => void } = {}): Promise<T> {
  // 8 Versuche: 1+2+4+8+16+32+64 s ≈ 2 min – länger als Googles Minuten-Fenster für die Nutzer-Quote
  const versuche = opt.versuche ?? 8;
  const basis = opt.basisMs ?? 1000;
  const warte = opt.warte ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (err) {
      if (i >= versuche - 1 || !wiederholbar(err)) throw err;
      const ms = Math.max(retryAfterMs(err) ?? 0, Math.min(64_000, basis * 2 ** i)) + Math.floor(Math.random() * 500);
      opt.log?.(`API-Grenze/Fehler (${(err as any)?.code ?? (err as any)?.status}) – neuer Versuch in ${Math.round(ms / 1000)} s`);
      await warte(ms);
    }
  }
}

export function zuMail(m: any): Mail {
  const headers: Record<string, string> = {};
  for (const h of m.payload?.headers ?? []) {
    const k = String(h.name).toLowerCase();
    // Authentication-Results: nur den obersten (von Google gesetzten) behalten
    if (headers[k] === undefined) headers[k] = String(h.value ?? '');
  }
  return {
    id: m.id, threadId: m.threadId, labelIds: m.labelIds ?? [], snippet: m.snippet ?? '',
    internalDate: Number(m.internalDate ?? 0), sizeEstimate: m.sizeEstimate, headers,
  };
}

/**
 * Drossel (Token-Eimer): höchstens `proSekunde` Quoten-Einheiten pro Sekunde.
 * Gmail begrenzt die Einheiten pro Nutzer und Minute – die Drossel hält das Programm von sich aus deutlich darunter.
 */
export class Drossel {
  private vorrat: number;
  private stand: number;
  constructor(private proSekunde = 50, private eimer = 250, private jetzt: () => number = Date.now,
    private warte: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))) {
    this.vorrat = eimer; this.stand = jetzt();
  }
  private auffuellen() {
    const t = this.jetzt();
    this.vorrat = Math.min(this.eimer, this.vorrat + ((t - this.stand) / 1000) * this.proSekunde);
    this.stand = t;
  }
  private kette: Promise<void> = Promise.resolve();
  private gesperrtBis = 0;
  /** Google hat abgelehnt: ALLE Anfragen warten gemeinsam (sonst feuern die anderen weiter und das Minutenfenster bleibt überzogen). */
  get gesperrtBisZeit() { return this.gesperrtBis > this.jetzt() ? this.gesperrtBis : 0; }
  pause(ms: number) { this.gesperrtBis = Math.max(this.gesperrtBis, this.jetzt() + ms); this.vorrat = Math.min(this.vorrat, 0); }
  /** Wartet, bis `einheiten` verfügbar sind (Aufrufe werden der Reihe nach bedient).
   *  vorrang = Tiry klickt gerade (Ordner öffnen, Zurückholen …): überholt die Hintergrund-Schlange, zieht nur vom Vorrat ab. */
  async nimm(einheiten: number, vorrang = false): Promise<void> {
    if (vorrang) {
      while (this.jetzt() < this.gesperrtBis) await this.warte(this.gesperrtBis - this.jetzt());
      this.auffuellen(); this.vorrat -= einheiten; // darf kurz ins Minus – der Hintergrund wartet dafür etwas länger
      return;
    }
    return this.nimmDerReihe(einheiten);
  }
  private nimmDerReihe(einheiten: number): Promise<void> {
    const schritt = this.kette.then(async () => {
      while (this.jetzt() < this.gesperrtBis) await this.warte(this.gesperrtBis - this.jetzt());
      this.auffuellen();
      while (this.vorrat < einheiten) {
        await this.warte(Math.ceil(((einheiten - this.vorrat) / this.proSekunde) * 1000));
        this.auffuellen();
      }
      this.vorrat -= einheiten;
    });
    this.kette = schritt.catch(() => {});
    return schritt;
  }
}

/**
 * Hat sich im Postfach wirklich etwas geändert? Entwürfe zählen nicht – der Abgleich PC ⇄ Handy legt
 * ständig Stand-Entwürfe ab; sonst würde jedes Gerät bei jedem Abgleich die ganze Liste neu laden (Echo).
 */
export function echteAenderung(history: any[]): boolean {
  const echt = (x: any) => !!x?.message && !(x.message.labelIds ?? []).includes('DRAFT');
  return history.some((h) => [...(h.messagesAdded ?? []), ...(h.labelsAdded ?? []), ...(h.labelsRemoved ?? [])].some(echt)
    || (h.messagesDeleted ?? []).some((x: any) => x?.message?.labelIds && echt(x)));
}

/** Echte Umsetzung über das offizielle googleapis-Paket. */
export function erzeugeGoogleGmail(auth: any, zaehle: (methode: string, einheiten: number) => void, log?: (s: string) => void): GmailPort {
  // Lazy-Import, damit Tests ohne googleapis-Initialisierung laufen.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { google } = require('googleapis') as typeof import('googleapis');
  const gmail = google.gmail({ version: 'v1', auth });
  const me = 'me';
  // Google zählt je Minute (15.000 Einheiten für PC + Handy zusammen). 120/s = 7.200 je Minute: bleibt sicher darunter,
  // auch wenn das Handy gleichzeitig arbeitet. Höher drehen hat am 29.11. das Limit gerissen – dann ging auch am Handy nichts mehr.
  // PC 80/s (4.800/min) + Handy 40/s (2.400/min) = ~50 % von Googles 15.000/min – genug Luft auch bei Spitzen
  const drossel = new Drossel(80, 240);
  // Google begrenzt auch, wie viele Anfragen GLEICHZEITIG laufen dürfen (je Nutzer). Höchstens 8 auf einmal –
  // sonst lehnt Google ab („Too many concurrent requests“) und alles hängt im Wiederholen.
  let laufend = 0; const warteschlange: Array<() => void> = [];
  // Klicks von Tiry (vorrang) kommen in der Warteschlange ganz nach vorn
  const platz = (vorrang: boolean) => new Promise<void>((r) => { if (laufend < 8) { laufend++; r(); } else if (vorrang) warteschlange.unshift(() => { laufend++; r(); }); else warteschlange.push(() => { laufend++; r(); }); });
  const frei = () => { laufend--; warteschlange.shift()?.(); };
  const rufMit = async <T>(vorrang: boolean, methode: string, fn: () => Promise<T>): Promise<T> =>
    mitBackoff(async () => {
      const e = QUOTE[methode] ?? 5;
      await drossel.nimm(e, vorrang);
      await platz(vorrang);
      try { zaehle(methode, e); return await fn(); }
      catch (err) { if (wiederholbar(err)) drossel.pause(Math.max(retryAfterMs(err) ?? 0, 20_000)); throw err; }
      finally { frei(); }
    }, { log });

  async function parallel<T, R>(items: T[], n: number, f: (t: T) => Promise<R>): Promise<R[]> {
    const out: R[] = new Array(items.length);
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) { const k = i++; out[k] = await f(items[k]); }
    }));
    return out;
  }

  const standIds = new Map<string, string>(); // Betreff → Entwurfs-ID (Live-Abgleich)
  // Zwei Zugänge zur selben Drossel: normal (Hintergrund) und mit Vorrang (Postfach-Oberfläche, Zurückholen)
  const bau = (vorrang: boolean): GmailPort => {
  const ruf = <T>(methode: string, fn: () => Promise<T>) => rufMit(vorrang, methode, fn);
  return {
    bremseBis: () => drossel.gesperrtBisZeit,
    async profil() {
      const r = await ruf('getProfile', () => gmail.users.getProfile({ userId: me }));
      return { email: r.data.emailAddress ?? '', historyId: String(r.data.historyId ?? '') };
    },
    async liste(q, pageToken, max = 100) {
      const r = await ruf('messages.list', () => gmail.users.messages.list({ userId: me, q, pageToken, maxResults: max, includeSpamTrash: false }));
      return { ids: (r.data.messages ?? []).map((m) => m.id!), nextPageToken: r.data.nextPageToken ?? undefined };
    },
    async holeMetadaten(ids) {
      // höchstens 12 gleichzeitig – schont die Nutzer-Quote, 429 wird zusätzlich per Backoff abgefangen.
      const mails = await parallel(ids, 12, async (id) => {
        try {
          const r = await ruf('messages.get', () => gmail.users.messages.get({ userId: me, id, format: 'metadata', metadataHeaders: METADATEN_HEADER }));
          return zuMail(r.data);
        } catch (err: any) {
          if (err?.code === 404 || err?.status === 404) return null; // inzwischen gelöscht
          throw err;
        }
      });
      return mails.filter((m): m is Mail => !!m);
    },
    async history(startHistoryId, pageToken) {
      try {
        const r = await ruf('history.list', () => gmail.users.history.list({ userId: me, startHistoryId, pageToken, maxResults: 500 }));
        const ids: string[] = [];
        for (const h of r.data.history ?? []) for (const a of h.messagesAdded ?? []) if (a.message?.id) ids.push(a.message.id);
        return { neueIds: [...new Set(ids)], historyId: String(r.data.historyId ?? startHistoryId), nextPageToken: r.data.nextPageToken ?? undefined, geaendert: echteAenderung(r.data.history ?? []) };
      } catch (err: any) {
        if (err?.code === 404 || err?.status === 404) throw new HistoryZuAlt();
        throw err;
      }
    },
    async modify(id, add, remove) {
      await ruf('messages.modify', () => gmail.users.messages.modify({ userId: me, id, requestBody: { addLabelIds: add, removeLabelIds: remove } }));
    },
    async batchModify(ids, add, remove) {
      for (let i = 0; i < ids.length; i += 1000) {
        const teil = ids.slice(i, i + 1000);
        await ruf('messages.batchModify', () => gmail.users.messages.batchModify({ userId: me, requestBody: { ids: teil, addLabelIds: add, removeLabelIds: remove } }));
      }
    },
    async batchDelete(ids) {
      for (let i = 0; i < ids.length; i += 1000) {
        const teil = ids.slice(i, i + 1000);
        await ruf('messages.batchDelete', () => gmail.users.messages.batchDelete({ userId: me, requestBody: { ids: teil } }));
      }
    },
    async trash(id) { await ruf('messages.trash', () => gmail.users.messages.trash({ userId: me, id })); },
    async untrash(id) { await ruf('messages.untrash', () => gmail.users.messages.untrash({ userId: me, id })); },
    async labels() {
      const r = await ruf('labels.list', () => gmail.users.labels.list({ userId: me }));
      return (r.data.labels ?? []).map((l) => ({ id: l.id!, name: l.name! }));
    },
    async labelLoeschen(id) { await ruf('labels.delete', () => gmail.users.labels.delete({ userId: me, id })); },
    async labelAnlegen(name) {
      const r = await ruf('labels.create', () => gmail.users.labels.create({ userId: me, requestBody: { name, labelListVisibility: 'labelShow', messageListVisibility: 'show' } }));
      return r.data.id!;
    },
    async filterListe() {
      const r = await ruf('filters.list', () => gmail.users.settings.filters.list({ userId: me }));
      return (r.data.filter ?? []).map((f) => ({ id: f.id!, criteria: (f.criteria ?? {}) as FilterKriterien, action: (f.action ?? {}) as FilterAktion }));
    },
    async filterAnlegen(criteria, action) {
      const r = await ruf('filters.create', () => gmail.users.settings.filters.create({ userId: me, requestBody: { criteria, action } }));
      return r.data.id!;
    },
    async filterLoeschen(id) { await ruf('filters.delete', () => gmail.users.settings.filters.delete({ userId: me, id })); },
    async sendeMail(raw, threadId) {
      // Immer als Datei hochladen (Upload-Verfahren): die Mail geht 1:1 raus, ohne sie noch einmal in Text umzuwandeln
      // – spart rund ein Drittel der Übertragung und geht bis 35 MB
      await ruf('messages.send', () => gmail.users.messages.send({ userId: me, requestBody: { threadId }, media: { mimeType: 'message/rfc822', body: raw } }));
    },
    async listeOrdner(labelId, q, pageToken, max = 50) {
      const r = await ruf('messages.list', () => gmail.users.messages.list({ userId: me, labelIds: labelId ? [labelId] : undefined, q: q || undefined,
        pageToken, maxResults: max, includeSpamTrash: labelId === 'TRASH' || labelId === 'SPAM' }));
      return { ids: (r.data.messages ?? []).map((m) => m.id!), nextPageToken: r.data.nextPageToken ?? undefined, geschaetzt: r.data.resultSizeEstimate ?? undefined };
    },
    async holeVoll(id) {
      const r = await ruf('messages.get', () => gmail.users.messages.get({ userId: me, id, format: 'full' }));
      return r.data;
    },
    async anhang(mailId, anhangId) {
      const r = await ruf('messages.attachments.get', () => gmail.users.messages.attachments.get({ userId: me, messageId: mailId, id: anhangId }));
      return new Uint8Array(Buffer.from(String(r.data.data ?? '').replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
    },
    async labelInfo(id) {
      const r = await ruf('labels.get', () => gmail.users.labels.get({ userId: me, id }));
      return { ungelesen: r.data.threadsUnread ?? r.data.messagesUnread ?? 0, gesamt: r.data.messagesTotal ?? 0 }; // wie Gmail: ungelesene Unterhaltungen
    },
    async entwurfDatei(betreff) {
      const l = await ruf('drafts.list', () => gmail.users.drafts.list({ userId: me, maxResults: 5, q: `subject:"${betreff.split('(')[0].trim()}"` }));
      const id = l.data.drafts?.[0]?.id; if (!id) return null;
      const d = await ruf('drafts.get', () => gmail.users.drafts.get({ userId: me, id, format: 'full' }));
      const teil = (function such(p: any): any { if (!p) return null; if (p.filename === 'daten.json') return p; for (const k of p.parts ?? []) { const t = such(k); if (t) return t; } return null; })(d.data.message?.payload);
      if (!teil) return null;
      let daten = teil.body?.data as string | undefined;
      if (!daten && teil.body?.attachmentId) daten = (await ruf('messages.attachments.get', () => gmail.users.messages.attachments.get({ userId: me, messageId: d.data.message!.id!, id: teil.body.attachmentId }))).data.data ?? undefined;
      return daten ? Buffer.from(daten.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8') : null;
    },
    async standText(betreff) {
      // Stand des anderen Geräts: Entwurf direkt per gemerkter ID lesen (1 Abfrage), sonst suchen
      const text = (d: any): string | null => {
        const such = (p: any): any => { if (!p) return null; if (/text\/plain/i.test(p.mimeType ?? '') && p.body?.data) return p; for (const k of p.parts ?? []) { const t = such(k); if (t) return t; } return null; };
        const t = such(d?.message?.payload); return t ? Buffer.from(t.body.data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8') : null;
      };
      const id0 = standIds.get(betreff);
      if (id0) {
        try { const d = await ruf('drafts.get', () => gmail.users.drafts.get({ userId: me, id: id0, format: 'full' })); const t = text(d.data); if (t?.includes('TIRYS-MAILS-STAND')) return t; }
        catch (e: any) { if ((e?.code ?? e?.status) !== 404) throw e; }
        standIds.delete(betreff);
      }
      const l = await ruf('drafts.list', () => gmail.users.drafts.list({ userId: me, maxResults: 5, q: `subject:"${betreff.split('(')[0].trim()}"` }));
      const id = l.data.drafts?.[0]?.id; if (!id) return null;
      standIds.set(betreff, id);
      const d = await ruf('drafts.get', () => gmail.users.drafts.get({ userId: me, id, format: 'full' }));
      return text(d.data);
    },
    async entwurfSchreiben(raw, draftId, threadId) {
      const media = { mimeType: 'message/rfc822', body: raw };
      if (draftId) {
        try { await ruf('drafts.update', () => gmail.users.drafts.update({ userId: me, id: draftId, requestBody: { id: draftId, message: { threadId } }, media })); return draftId; }
        catch (e: any) { if ((e?.code ?? e?.status) !== 404) throw e; }
      }
      const r = await ruf('drafts.create', () => gmail.users.drafts.create({ userId: me, requestBody: { message: { threadId } }, media }));
      return r.data.id!;
    },
    async entwurfEntfernen(draftId) {
      try { await ruf('drafts.delete', () => gmail.users.drafts.delete({ userId: me, id: draftId })); }
      catch (e: any) { if ((e?.code ?? e?.status) !== 404) throw e; }
    },
    async entwurfZuNachricht(messageId) {
      let pageToken: string | undefined;
      do {
        const r = await ruf('drafts.list', () => gmail.users.drafts.list({ userId: me, maxResults: 500, pageToken }));
        const d = (r.data.drafts ?? []).find((x) => x.message?.id === messageId);
        if (d?.id) return d.id;
        pageToken = r.data.nextPageToken ?? undefined;
      } while (pageToken);
      return null;
    },
    async standSpeichern(raw, draftId) {
      const b64 = Buffer.from(raw, 'utf8').toString('base64url');
      if (draftId) {
        try { await ruf('drafts.update', () => gmail.users.drafts.update({ userId: me, id: draftId, requestBody: { id: draftId, message: { raw: b64 } } })); return draftId; }
        catch (e: any) { if ((e?.code ?? e?.status) !== 404) throw e; } // Entwurf gelöscht → neu anlegen
      }
      const r = await ruf('drafts.create', () => gmail.users.drafts.create({ userId: me, requestBody: { message: { raw: b64 } } }));
      return r.data.id!;
    },
  };
  };
  const basis = bau(false);
  basis.vorrang = bau(true);
  return basis;
}
