// Gmail im Arbeitsspeicher: für Tests und den Demo-Modus (bildet Labels, Papierkorb und History nach).
import type { GmailPort, FilterAktion, FilterKriterien } from './gmail';
import { HistoryZuAlt } from './gmail';
import type { Mail } from './types';
import { bytesZuBase64, base64ZuBytes } from './mime';
import { dekodiereMimeWort } from './headers';

export class SpeicherGmail implements GmailPort {
  mails = new Map<string, Mail>();
  labelListe: Array<{ id: string; name: string }> = [];
  filter: Array<{ id: string; criteria: FilterKriterien; action: FilterAktion }> = [];
  gesendet: string[] = [];
  aufrufe: string[] = [];
  historyId = 100;
  verlauf: Array<{ h: number; id: string }> = [];
  historyZuAlt = false;
  email = 'tiry@gmail.com';

  hinzufuegen(m: Mail, neu = true) {
    this.mails.set(m.id, structuredClone(m));
    if (neu) { this.historyId++; this.verlauf.push({ h: this.historyId, id: m.id }); }
  }
  get(id: string) { return this.mails.get(id)!; }

  async profil() { this.aufrufe.push('profil'); return { email: this.email, historyId: String(this.historyId) }; }
  async liste(q: string, pageToken?: string, max = 100) {
    this.aufrufe.push(`liste:${q}`);
    let alle = [...this.mails.values()];
    if (/(^|\s)in:sent/.test(q)) alle = alle.filter((m) => m.labelIds.includes('SENT'));
    else if (/(^|\s)in:inbox/.test(q)) alle = alle.filter((m) => m.labelIds.includes('INBOX'));
    else alle = alle.filter((m) => !m.labelIds.includes('SENT') && !m.labelIds.includes('TRASH'));
    const start = pageToken ? Number(pageToken) : 0;
    const ids = alle.slice(start, start + max).map((m) => m.id);
    return { ids, nextPageToken: start + max < alle.length ? String(start + max) : undefined };
  }
  async holeMetadaten(ids: string[]) { this.aufrufe.push(`get:${ids.length}`); return ids.map((i) => this.mails.get(i)).filter(Boolean).map((m) => structuredClone(m!)); }
  async history(start: string) {
    this.aufrufe.push('history');
    if (this.historyZuAlt) throw new HistoryZuAlt();
    const ids = this.verlauf.filter((v) => v.h > Number(start)).map((v) => v.id);
    return { neueIds: ids, historyId: String(this.historyId), geaendert: ids.length > 0 };
  }
  async modify(id: string, add: string[], remove: string[]) {
    this.aufrufe.push(`modify:${id}`);
    const m = this.mails.get(id)!;
    m.labelIds = [...new Set([...m.labelIds.filter((l) => !remove.includes(l)), ...add])];
  }
  async batchModify(ids: string[], add: string[], remove: string[]) {
    this.aufrufe.push(`batchModify:${ids.length}`);
    for (const id of ids) { const m = this.mails.get(id)!; m.labelIds = [...new Set([...m.labelIds.filter((l) => !remove.includes(l)), ...add])]; }
  }
  // Wie Gmail: Papierkorb setzt TRASH und nimmt INBOX weg; untrash nimmt TRASH weg (INBOX kommt nicht automatisch zurück)
  // Wie Gmail: Papierkorb und Spam schließen sich aus
  async trash(id: string) { this.aufrufe.push(`trash:${id}`); const m = this.mails.get(id)!; m.labelIds = [...m.labelIds.filter((l) => l !== 'INBOX' && l !== 'SPAM'), 'TRASH']; }
  async batchDelete(ids: string[]) { this.aufrufe.push(`batchDelete:${ids.length}`); for (const id of ids) this.mails.delete(id); }
  async untrash(id: string) { this.aufrufe.push(`untrash:${id}`); const m = this.mails.get(id)!; m.labelIds = m.labelIds.filter((l) => l !== 'TRASH'); }
  async labels() { return [...this.labelListe]; }
  async labelLoeschen(id: string) { this.labelListe = this.labelListe.filter((l) => l.id !== id); for (const m of this.mails.values()) m.labelIds = m.labelIds.filter((l) => l !== id); }
  async labelAnlegen(name: string) {
    if (this.labelListe.some((l) => l.name === name)) throw new Error('exists');
    const id = `Label_${this.labelListe.length + 1}`; this.labelListe.push({ id, name }); return id;
  }
  async filterListe() { return [...this.filter]; }
  async filterAnlegen(criteria: FilterKriterien, action: FilterAktion) { const id = `f${this.filter.length + 1}`; this.filter.push({ id, criteria, action }); return id; }
  async filterLoeschen(id: string) { this.filter = this.filter.filter((f) => f.id !== id); }
  async sendeMail(raw: string, threadId?: string) {
    this.gesendet.push(raw);
    const id = `gesendet${this.gesendet.length}`;
    const h = (k: string) => (new RegExp(`^${k}: (.*)$`, 'mi').exec(raw)?.[1] ?? '').trim();
    this.hinzufuegen({ id, threadId: threadId ?? id, labelIds: ['SENT'], snippet: '', internalDate: Date.now(), headers: { from: h('From'), to: h('To'), subject: h('Subject') } }, false);
  }
  /** Volltexte für Demo/Tests: id → { html, text } */
  inhalte = new Map<string, { html?: string; text?: string; dateien?: Array<{ name: string; mime: string; daten: Uint8Array }> }>();
  async listeOrdner(labelId: string | null, q: string, pageToken?: string, max = 50) {
    // wie Gmail: ohne Ordner nicht in Papierkorb/Spam – außer mit „in:anywhere“ (Suche überall)
    let alle = [...this.mails.values()].filter((m) => (labelId ? m.labelIds.includes(labelId) : /(^|\s)in:anywhere/.test(q) || (!m.labelIds.includes('TRASH') && !m.labelIds.includes('SPAM'))));
    if (/(^|\s)in:inbox/.test(q)) alle = alle.filter((m) => m.labelIds.includes('INBOX'));
    if (/(^|\s)is:unread/.test(q)) alle = alle.filter((m) => m.labelIds.includes('UNREAD'));
    if (/(^|\s)-is:starred/.test(q)) alle = alle.filter((m) => !m.labelIds.includes('STARRED'));
    else if (/(^|\s)is:starred/.test(q)) alle = alle.filter((m) => m.labelIds.includes('STARRED'));
    q = q.replace(/(^|\s)-?[a-z_]+:\S+/gi, ' ').trim(); // Such-Befehle (in:, is:, older_than: …) sind keine Wörter
    if (q) { const w = q.toLowerCase(); alle = alle.filter((m) => `${m.headers.from} ${m.headers.subject} ${m.snippet}`.toLowerCase().includes(w)); }
    alle.sort((a, b) => b.internalDate - a.internalDate);
    const start = pageToken ? Number(pageToken) : 0;
    return { ids: alle.slice(start, start + max).map((m) => m.id), nextPageToken: start + max < alle.length ? String(start + max) : undefined, geschaetzt: alle.length };
  }
  async holeVoll(id: string) {
    const m = this.mails.get(id);
    if (!m) throw Object.assign(new Error('nicht gefunden'), { code: 404 });
    const inh = this.inhalte.get(id) ?? { text: `${m.headers.subject ?? ''}\n\n${m.snippet}` };
    const b = (s: string) => bytesZuBase64(new TextEncoder().encode(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const parts: any[] = [];
    if (inh.text) parts.push({ mimeType: 'text/plain', headers: [{ name: 'Content-Type', value: 'text/plain; charset=UTF-8' }], body: { data: b(inh.text) } });
    if (inh.html) parts.push({ mimeType: 'text/html', headers: [{ name: 'Content-Type', value: 'text/html; charset=UTF-8' }], body: { data: b(inh.html) } });
    const kopf = Object.entries(m.headers).map(([name, value]) => ({ name, value }));
    if (inh.dateien?.length) {
      // Mail mit Anhängen: multipart/mixed wie bei Gmail (Inhalt + Dateien mit attachmentId)
      const dateien = inh.dateien.map((d, i) => ({ mimeType: d.mime, filename: d.name, headers: [{ name: 'Content-Type', value: d.mime }, { name: 'Content-Disposition', value: `attachment; filename="${d.name}"` }], body: { attachmentId: `a${i}`, size: d.daten.length } }));
      return { id: m.id, threadId: m.threadId, labelIds: [...m.labelIds], internalDate: String(m.internalDate),
        payload: { mimeType: 'multipart/mixed', headers: [...kopf.filter((k) => k.name.toLowerCase() !== 'content-type'), { name: 'Content-Type', value: 'multipart/mixed' }], parts: [{ mimeType: 'multipart/alternative', headers: [], parts }, ...dateien] } };
    }
    return { id: m.id, threadId: m.threadId, labelIds: [...m.labelIds], internalDate: String(m.internalDate),
      payload: { mimeType: 'multipart/alternative', headers: kopf, parts } };
  }
  async anhang(mailId: string, anhangId: string) {
    const d = this.inhalte.get(mailId)?.dateien?.[Number(anhangId.slice(1))];
    return d ? d.daten : new Uint8Array();
  }
  /** Mail-Entwürfe: Entwurfs-ID → Nachrichten-ID (die Nachricht liegt mit Label DRAFT in mails) */
  mailEntwuerfe = new Map<string, string>();
  async entwurfSchreiben(raw: string, draftId: string | null, threadId?: string) {
    const id = draftId && this.mailEntwuerfe.has(draftId) ? draftId : `d${this.mailEntwuerfe.size + 1}-${Date.now().toString(36)}`;
    const alt = this.mailEntwuerfe.get(id); if (alt) this.mails.delete(alt);
    const msg = `dm-${id}-${Date.now().toString(36)}`;
    const kopf = (k: string) => (new RegExp(`^${k}: (.*)$`, 'mi').exec(raw)?.[1] ?? '').trim();
    const teil = raw.split(/\r?\n\r?\n/).slice(1).join('\n\n').replace(/\s+/g, '');
    let text = ''; try { text = new TextDecoder().decode(Uint8Array.from(atob(teil), (c) => c.charCodeAt(0))); } catch { /* egal */ }
    this.hinzufuegen({ id: msg, threadId: threadId ?? msg, labelIds: ['DRAFT'], snippet: text.slice(0, 120), internalDate: Date.now(),
      headers: { from: kopf('From'), to: kopf('To'), cc: kopf('Cc'), subject: dekodiereMimeWort(kopf('Subject')) } }, false);
    this.inhalte.set(msg, { text });
    this.mailEntwuerfe.set(id, msg);
    return id;
  }
  async entwurfEntfernen(draftId: string) { const m = this.mailEntwuerfe.get(draftId); if (m) this.mails.delete(m); this.mailEntwuerfe.delete(draftId); }
  async entwurfZuNachricht(messageId: string) { for (const [d, m] of this.mailEntwuerfe) if (m === messageId) return d; return null; }
  /** Entwürfe (nur für den Aufräumer-Stand): id → roher Text */
  entwuerfe = new Map<string, string>();
  async standSpeichern(raw: string, id: string | null) { const neu = id && this.entwuerfe.has(id) ? id : `entwurf${this.entwuerfe.size + 1}`; this.entwuerfe.set(neu, raw); return neu; }
  private betreffVon(raw: string) { const m = /^Subject: (.*)$/m.exec(raw); return m ? dekodiereMimeWort(m[1].trim()) : ''; }
  async standText(betreff: string) { for (const r of this.entwuerfe.values()) if (this.betreffVon(r) === betreff) return r; return null; }
  async entwurfDatei(betreff: string) {
    const r = await this.standText(betreff); if (!r) return null;
    const m = /filename="daten\.json"\r\nContent-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)\r\n--/.exec(r);
    return m ? new TextDecoder().decode(base64ZuBytes(m[1])) : null;
  }
  async labelInfo(id: string) {
    const alle = [...this.mails.values()].filter((m) => m.labelIds.includes(id));
    return { gesamt: alle.length, ungelesen: alle.filter((m) => m.labelIds.includes('UNREAD')).length };
  }
}
