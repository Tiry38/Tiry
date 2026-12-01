// Mails zerlegen (Gmail „full“-Format) und neue Mails als RFC-822 bauen.
import { zerlegeAdressText, formatAdresse } from './headers';

export interface Anhang { name: string; mime: string; groesse: number; anhangId: string; cid: string | null; inline: boolean }
export interface VolleMail {
  id: string; threadId: string; labelIds: string[]; datum: number;
  headers: Record<string, string>;
  html: string | null; text: string | null; anhaenge: Anhang[];
}

// Base64 ohne Node-Buffer, damit derselbe Code auch in der Handy-App (Browser) läuft
export function bytesZuBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(b.subarray(i, i + 0x8000)));
  return btoa(s);
}
export function base64ZuBytes(s: string): Uint8Array {
  const bin = atob(s.replace(/\s+/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const utf8Base64 = (s: string) => bytesZuBase64(new TextEncoder().encode(s));

export function base64urlZuBytes(s: string): Uint8Array {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  return base64ZuBytes(t + '='.repeat((4 - (t.length % 4)) % 4));
}

function zeichensatz(contentType: string | undefined): string {
  const m = /charset="?([^";\s]+)"?/i.exec(contentType ?? '');
  return (m?.[1] ?? 'utf-8').toLowerCase();
}

export function dekodiere(bytes: Uint8Array, charset: string): string {
  try { return new TextDecoder(charset).decode(bytes); } catch { return new TextDecoder('utf-8').decode(bytes); }
}

function kopf(part: any): Record<string, string> {
  const h: Record<string, string> = {};
  for (const x of part?.headers ?? []) { const k = String(x.name).toLowerCase(); if (h[k] === undefined) h[k] = String(x.value ?? ''); }
  return h;
}

/** Zerlegt die Antwort von messages.get(format: 'full'). */
export function zerlegeVoll(m: any): VolleMail {
  const out: VolleMail = { id: m.id, threadId: m.threadId, labelIds: m.labelIds ?? [], datum: Number(m.internalDate ?? 0), headers: kopf(m.payload), html: null, text: null, anhaenge: [] };
  const alsAnhang = new Set<Anhang>(); // Content-Disposition: attachment → nie inline
  type Inhalt = { html: string | null; text: string | null; bildCid?: string };
  const lauf = (p: any): Inhalt => {
    if (!p) return { html: null, text: null };
    const h = kopf(p);
    const typ = String(p.mimeType ?? '').toLowerCase();
    const dispo = (h['content-disposition'] ?? '').toLowerCase();
    if (p.filename || p.body?.attachmentId) {
      if (p.body?.attachmentId || p.body?.data) {
        const a: Anhang = {
          name: p.filename || 'anhang', mime: typ || 'application/octet-stream', groesse: Number(p.body?.size ?? 0),
          anhangId: p.body?.attachmentId ?? '', cid: (h['content-id'] ?? '').replace(/[<>]/g, '').trim() || null, inline: false,
        };
        out.anhaenge.push(a);
        if (dispo.startsWith('attachment')) alsAnhang.add(a);
        // Bild zwischen Textteilen (iOS: multipart/mixed [html, Foto, html]) – an seiner Stelle zeigen
        if (a.cid && dispo.startsWith('inline') && /^image\//.test(a.mime)) return { html: null, text: null, bildCid: a.cid };
      }
      return { html: null, text: null };
    }
    if (typ === 'text/html' && p.body?.data) return { html: dekodiere(base64urlZuBytes(p.body.data), zeichensatz(h['content-type'])), text: null };
    if (typ === 'text/plain' && p.body?.data) return { html: null, text: dekodiere(base64urlZuBytes(p.body.data), zeichensatz(h['content-type'])) };
    const kinder = (p.parts ?? []).map(lauf) as Inhalt[];
    if (typ === 'multipart/mixed') {
      // alle Textteile der Reihe nach aneinanderhängen; Bilder dazwischen (nur mit HTML-Fassung und wenn das HTML sie nicht schon selbst zeigt)
      const mitHtml = kinder.some((k) => k.html !== null);
      // Text-Teil, dessen Inhalt schon in einem HTML-Geschwister steht (Text + HTML derselben Nachricht), nicht doppelt zeigen
      const flach = (x: string) => x.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
      const htmlFlach = kinder.filter((k) => k.html !== null).map((k) => flach(k.html!));
      const doppelt = (t: string) => { const f = flach(t); return !!f && htmlFlach.some((x) => x.includes(f)); };
      const html = mitHtml ? kinder.map((k) => {
        if (k.bildCid) return kinder.some((x) => x.html?.includes(`cid:${k.bildCid}`)) ? null : `<img src="cid:${k.bildCid}" alt="" style="max-width:100%">`;
        return k.html ?? (k.text !== null && !doppelt(k.text) ? textZuHtml(k.text) : null);
      }).filter((x): x is string => x !== null).join('\n') : null;
      const texte = kinder.map((k) => k.text).filter((x): x is string => x !== null);
      return { html, text: texte.length ? texte.join('\n\n') : null };
    }
    // alternative/related/sonstige: die erste vorhandene Fassung (Bilder in related zeigt das HTML selbst per cid:)
    return { html: kinder.find((k) => k.html !== null)?.html ?? null, text: kinder.find((k) => k.text !== null)?.text ?? null };
  };
  const inhalt = lauf(m.payload);
  out.html = inhalt.html; out.text = inhalt.text;
  // inline nur, wenn die HTML-Fassung das Bild wirklich über cid: zeigt – sonst steht es in der Anhangsliste
  for (const a of out.anhaenge) a.inline = !!a.cid && !alsAnhang.has(a) && !!out.html && out.html.includes(`cid:${a.cid}`);
  return out;
}

/** Text → einfaches, sicheres HTML (Links klickbar, Zeilenumbrüche erhalten). */
export function textZuHtml(t: string): string {
  const esc = t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  return `<div style="white-space:pre-wrap;font:15px/1.5 system-ui,sans-serif">${esc.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</div>`;
}

function wort(s: string): string {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${utf8Base64(s)}?=`;
}
/** Text als RFC-2047-Wörter, jedes höchstens 75 Zeichen (≤ 45 Bytes je Wort, nie mitten in einem Zeichen getrennt). */
function woerter(s: string): string[] {
  const out: string[] = []; let teil = '', bytes = 0;
  for (const z of s) {
    const n = new TextEncoder().encode(z).length;
    if (bytes + n > 45 && teil) { out.push(teil); teil = ''; bytes = 0; }
    teil += z; bytes += n;
  }
  if (teil || !out.length) out.push(teil);
  return out.map((t) => `=?UTF-8?B?${utf8Base64(t)}?=`);
}
const nurAscii = (s: string) => /^[\x20-\x7e]*$/.test(s);
/** Betreff: ASCII bleibt lesbar (gefaltet wird an Leerzeichen), sonst mehrere kurze encoded-words. */
function betreffKopf(s: string): string {
  return nurAscii(s) && !s.split(' ').some((w) => w.length > 900) ? s : woerter(s).join(' ');
}
function adressen(liste: string[]): string {
  // Liste kann auch „a, b“ als einen Eintrag enthalten – Kommas in "…" gehören zum Namen
  return liste.flatMap((a) => zerlegeAdressText(a)).map((a) => {
    const m = /^(.*?)<([^<>]+)>$/.exec(a);
    if (!m) return a.replace(/^"|"$/g, '');
    const name = m[1].trim().replace(/^"(.*)"$/, '$1').replace(/\\(["\\])/g, '$1').trim();
    const adresse = m[2].trim();
    if (!name) return adresse;
    // Umlaute → encoded-words; ASCII mit Sonderzeichen (, ; : @ . " ( ) < >) → in Anführungszeichen
    return nurAscii(name) ? formatAdresse(name, adresse) : `${woerter(name).join(' ')} <${adresse}>`;
  }).join(', ');
}
function kopfZeileSauber(s: string): string { return s.replace(/[\r\n]+/g, ' '); }
/** Kopfzeile falten (RFC 5322): Umbruch nur an Leerzeichen, Folgezeilen beginnen mit Leerzeichen – keine Zeile über 998 Zeichen. */
function falte(name: string, wert: string): string {
  let akt = `${name}:`;
  const zeilen: string[] = [];
  for (const w of kopfZeileSauber(wert).split(' ')) {
    if (w && akt !== `${name}:` && akt.length + 1 + w.length > 78) { zeilen.push(akt); akt = ` ${w}`; }
    else akt += ` ${w}`;
  }
  zeilen.push(akt);
  return zeilen.join('\r\n');
}
/** References: lange Verläufe auf die erste und die letzten 10 IDs kürzen (wie es RFC 5322 empfiehlt). */
function kurzeReferences(s: string): string {
  const ids = kopfZeileSauber(s).match(/<[^<>]+>/g) ?? kopfZeileSauber(s).split(/\s+/).filter(Boolean);
  return (ids.length > 11 ? [ids[0], ...ids.slice(-10)] : ids).join(' ');
}
/** Eindeutige Message-ID – damit lässt sich prüfen, ob eine Mail schon angekommen ist (kein Doppelversand). */
function neueMessageId(von: string): string {
  const domain = /@([A-Za-z0-9.-]+)>?\s*$/.exec(von.trim())?.[1] ?? 'tirys-mails.local';
  return `<tm.${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}@${domain}>`;
}

export interface Entwurf {
  von: string; an: string[]; cc?: string[]; bcc?: string[]; betreff: string; text: string;
  inReplyTo?: string; references?: string; threadId?: string;
  anhaenge?: Array<{ name: string; mime: string; daten: Uint8Array }>;
  /** Gestaltete HTML-Fassung (Vorlage); der Text bleibt als Rückfall für einfache Mailprogramme dabei. */
  html?: string;
  /** Eingebettete Bilder (cid:) – werden ohne „Bilder laden?“-Nachfrage angezeigt. */
  bilder?: Array<{ cid: string; mime: string; name: string; daten: Uint8Array }>;
}

/** Baut eine RFC-822-Nachricht (UTF-8, base64), optional mit Anhängen. */
export function baueMail(e: Entwurf): string {
  const zeilen = [
    falte('From', e.von),
    falte('To', adressen(e.an)),
    ...(e.cc?.length ? [falte('Cc', adressen(e.cc))] : []),
    ...(e.bcc?.length ? [falte('Bcc', adressen(e.bcc))] : []),
    falte('Subject', betreffKopf(kopfZeileSauber(e.betreff))),
    `Message-ID: ${neueMessageId(e.von)}`,
    ...(e.inReplyTo ? [falte('In-Reply-To', e.inReplyTo)] : []),
    ...(e.references ? [falte('References', kurzeReferences(e.references))] : []),
    'MIME-Version: 1.0',
  ];
  const b64 = (s: string) => utf8Base64(s).replace(/.{76}/g, '$&\r\n');
  const text64 = b64(e.text.replace(/\r?\n/g, '\r\n'));
  // Inhalt: nur Text – oder Text + HTML als multipart/alternative (Mailprogramme nehmen die beste Fassung)
  const alt = `tma-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const inhaltKopf = e.html ? [`Content-Type: multipart/alternative; boundary="${alt}"`] : ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64'];
  // HTML mit eingebetteten Bildern: multipart/related (HTML + Bilder gehören zusammen)
  const rel = `tmr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const htmlTeil = e.html && e.bilder?.length
    ? [`Content-Type: multipart/related; type="text/html"; boundary="${rel}"`, '',
       `--${rel}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(e.html),
       ...e.bilder.flatMap((b) => [`--${rel}`, `Content-Type: ${b.mime}; name="${b.name}"`, 'Content-Transfer-Encoding: base64',
         `Content-ID: <${b.cid}>`, `Content-Disposition: inline; filename="${b.name}"`, '', bytesZuBase64(b.daten).replace(/.{76}/g, '$&\r\n')]),
       `--${rel}--`]
    : ['Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(e.html ?? '')];
  const inhaltKoerper = e.html
    ? [`--${alt}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', text64,
       `--${alt}`, ...htmlTeil, `--${alt}--`]
    : [text64];
  if (!e.anhaenge?.length) return [...zeilen, ...inhaltKopf, '', ...inhaltKoerper].join('\r\n');
  const grenze = `tm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const teile = [
    `--${grenze}`, ...inhaltKopf, '', ...inhaltKoerper,
    ...e.anhaenge.flatMap((a) => [
      `--${grenze}`, `Content-Type: ${a.mime || 'application/octet-stream'}; name="${wort(a.name).replace(/"/g, '')}"`,
      `Content-Disposition: attachment; filename="${wort(a.name).replace(/"/g, '')}"`, 'Content-Transfer-Encoding: base64', '',
      bytesZuBase64(a.daten).replace(/.{76}/g, '$&\r\n'),
    ]),
    `--${grenze}--`,
  ];
  return [...zeilen, `Content-Type: multipart/mixed; boundary="${grenze}"`, '', ...teile].join('\r\n');
}

/** „Re: “ / „Fwd: “ nur einmal voranstellen. */
export function betreffMit(praefix: 'Re' | 'Fwd', betreff: string): string {
  const re = praefix === 'Re' ? /^(re|aw|antw)\s*:/i : /^(fwd?|wg|weitergeleitet)\s*:/i;
  return re.test(betreff.trim()) ? betreff : `${praefix}: ${betreff}`;
}
