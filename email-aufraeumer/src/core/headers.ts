// Header-Auswertung: Absender, List-Unsubscribe, Authentication-Results.

export interface Adresse { name: string; adresse: string; domain: string }

/** Zerlegt einen From-/To-Header in Name + Adresse. */
export function parseAdresse(wert: string | undefined): Adresse {
  const roh = (wert ?? '').trim();
  let name = '', adresse = '';
  const m = roh.match(/^(.*)<([^>]+)>\s*$/);
  if (m) {
    name = m[1].trim().replace(/^"(.*)"$/, '$1').replace(/\\(["\\])/g, '$1').trim();
    adresse = m[2].trim();
  } else {
    adresse = roh.replace(/^"|"$/g, '');
  }
  adresse = adresse.toLowerCase();
  const domain = adresse.includes('@') ? adresse.split('@').pop()!.trim() : '';
  return { name: dekodiereMimeWort(name), adresse, domain };
}

/**
 * Empfängerliste als Text an „,“ und „;“ zerlegen – aber nie innerhalb von "…" oder <…> („"Mustermann, Max" <max@kunde.de>“).
 * Teile ohne @ vor einem „Name <adresse>“ gehören zum Namen (Outlook kopiert „Mustermann, Max <max@kunde.de>“ ohne Anführungszeichen;
 * die Oberfläche zerlegt eingetippte Empfänger stur an Kommas – hier wird es wieder richtig zusammengesetzt).
 */
export function zerlegeAdressText(wert: string | undefined): string[] {
  if (!wert) return [];
  const teile: string[] = [];
  let akt = '', inZitat = false, inWinkel = false, maskiert = false;
  for (const z of wert) {
    if (maskiert) { akt += z; maskiert = false; continue; }
    if (z === '\\' && inZitat) { akt += z; maskiert = true; continue; }
    if (z === '"' && !inWinkel) inZitat = !inZitat;
    if (z === '<' && !inZitat) inWinkel = true;
    if (z === '>' && !inZitat) inWinkel = false;
    if ((z === ',' || z === ';') && !inZitat && !inWinkel) { teile.push(akt); akt = ''; } else akt += z;
  }
  teile.push(akt);
  const sauber = teile.map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < sauber.length; i++) {
    let t = sauber[i];
    // „Mustermann“ + „Max <max@kunde.de>“ → ein Empfänger (nur wenn der Teil selbst keine Adresse ist)
    while (!t.includes('@') && !t.includes('<') && i + 1 < sauber.length && /^[^<]*<[^<>]*@[^<>]*>$/.test(sauber[i + 1])) t = `${t}, ${sauber[++i]}`;
    out.push(t);
  }
  return out;
}

/** Mehrere Adressen (To/Cc/Bcc), kommagetrennt – Kommas in Anführungszeichen werden ignoriert. */
export function parseAdressListe(wert: string | undefined): Adresse[] {
  return zerlegeAdressText(wert).map(parseAdresse).filter((a) => a.adresse.includes('@'));
}

/** „Name <adresse>“ zum Anzeigen/Weitergeben – Namen mit Sonderzeichen (Komma, Punkt …) kommen in Anführungszeichen. */
export function formatAdresse(name: string, adresse: string): string {
  const n = name.trim();
  if (!n || n.toLowerCase() === adresse.toLowerCase()) return adresse;
  return /[()<>[\]:;@\\,."]/.test(n) ? `"${n.replace(/["\\]/g, '\\$&')}" <${adresse}>` : `${n} <${adresse}>`;
}

/** RFC-2047-Wörter (=?UTF-8?B?...?=) – Gmail liefert meist schon dekodiert, das ist der Rückfall. */
export function dekodiereMimeWort(s: string): string {
  // ohne Node-Buffer (läuft auch im Browser der Handy-App); Zeichensatz wird beachtet
  const dek = (b: Uint8Array, cs: string) => { try { return new TextDecoder(cs).decode(b); } catch { return new TextDecoder('utf-8').decode(b); } };
  const WORT = /=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g;
  // Leerraum zwischen zwei benachbarten Wörtern zählt nicht (RFC 2047, 6.2): „=?…?= =?…?=“ ergibt ein Wort
  const t = s.replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?[^?]+\?[BbQq]\?[^?]*\?=)/g, '$1');
  // Bytes aufeinanderfolgender Wörter mit gleichem Zeichensatz erst sammeln, dann dekodieren (ein Umlaut kann über die Wortgrenze gehen)
  let out = '', i = 0, puffer: number[] = [], cs = '';
  const leeren = () => { if (puffer.length) { out += dek(Uint8Array.from(puffer), cs); puffer = []; } };
  for (const m of t.matchAll(WORT)) {
    if (m.index! > i) { leeren(); out += t.slice(i, m.index); }
    const zs = m[1].split('*')[0].toLowerCase();
    if (zs !== cs) leeren();
    cs = zs;
    try {
      const bin = m[2].toUpperCase() === 'B' ? atob(m[3]) : m[3].replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, (_g: string, h: string) => String.fromCharCode(parseInt(h, 16)));
      for (const c of bin) puffer.push(c.charCodeAt(0) & 0xff);
    } catch { leeren(); out += m[3]; }
    i = m.index! + m[0].length;
  }
  leeren();
  return out + t.slice(i);
}

export interface ListUnsubscribe { http: string[]; mailto: string[]; oneClick: boolean }

/** List-Unsubscribe nach RFC 2369, One-Click nach RFC 8058. */
export function parseListUnsubscribe(wert: string | undefined, post: string | undefined): ListUnsubscribe | null {
  if (!wert) return null;
  const urls = [...wert.matchAll(/<([^>]+)>/g)].map((m) => m[1].trim());
  const http = urls.filter((u) => /^https:\/\//i.test(u)); // nur HTTPS – http:// wird nie aufgerufen
  const mailto = urls.filter((u) => /^mailto:/i.test(u));
  if (!http.length && !mailto.length) return null;
  const oneClick = !!post && /List-Unsubscribe=One-Click/i.test(post) && http.length > 0;
  return { http, mailto, oneClick };
}

export interface AuthErgebnis { spf: string | null; dkim: string | null; dmarc: string | null }

/** Liest spf=, dkim=, dmarc= aus Authentication-Results (der oberste Header stammt von Google selbst). */
export function parseAuthResults(wert: string | undefined): AuthErgebnis {
  const res: AuthErgebnis = { spf: null, dkim: null, dmarc: null };
  if (!wert) return res;
  for (const k of ['spf', 'dkim', 'dmarc'] as const) {
    const m = wert.match(new RegExp(`\\b${k}=([a-z]+)`, 'i'));
    if (m) res[k] = m[1].toLowerCase();
  }
  return res;
}

/** Registrierbare Domain grob bestimmen (für Vergleiche wie news.shop.de ~ shop.de). */
export function basisDomain(domain: string): string {
  const teile = domain.toLowerCase().split('.').filter(Boolean);
  if (teile.length <= 2) return teile.join('.');
  const zweistufig = ['co.uk', 'com.au', 'co.at', 'or.at', 'gv.at', 'com.br', 'co.jp'];
  const letzte2 = teile.slice(-2).join('.');
  if (zweistufig.includes(letzte2)) return teile.slice(-3).join('.');
  return letzte2;
}
