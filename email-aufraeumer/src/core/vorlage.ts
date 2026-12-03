// Mail-Vorlage „Nachtsee“: aus Tirys Text wird ein Brief, der aus der Nacht auftaucht.
// Konzept: Oben ein nächtlicher See, an dessen Horizont fünf Lichtsäulen in Tirys Spektrum-Farben stehen (sein Zeichen –
// und wie Bissanzeiger bei Nacht am Wasser). Ihr Spiegelbild zittert in den Wellen (animiertes GIF = das einzige Bewegtbild,
// das in Gmail, Apple Mail, Outlook und den Handy-Apps läuft). Darunter liest sich der Text wie ein Magazin: riesige Überschrift,
// asymmetrische Spalte, Bernstein als einziger Akzent, Maschinenschrift für Metadaten.
// Technik für alle Mailprogramme:
//  - nur Tabellen-Layout mit Inline-Styles (Outlook rendert mit Word), max. 600 px, fluid auf dem Handy
//  - durchgehend dunkel gestaltet (color-scheme: dark) – Mailprogramme drehen die Farben dann nicht um
//  - einziges Bild: das bewegte Kopfbild von GitHub Pages; ist es blockiert (Outlook), bleibt eine dunkle Fläche, nichts zerfällt
//  - Apple Mail/iOS bekommen zusätzlich eine CSS-Lichtbewegung; alle anderen ignorieren sie einfach
//  - kleiner als 102 KB, damit Gmail die Mail nicht abschneidet

import { trenneZitat, zitatTeile } from './zitat';
import type { Signatur } from './types';

export interface VorlageDaten {
  betreff: string;
  text: string;
  vonName: string;
  links?: Array<{ name: string; groesse: number; link: string }>;
  anhaenge?: Array<{ name: string; groesse: number }>;
  /** Datum für die Kopfzeile (Standard: jetzt) */
  datum?: Date;
  /** Signatur (Name, Adresse, Handy) – hängt an jeder Mail */
  signatur?: Partial<Signatur>;
  /** Bildquellen (Standard: im Netz). Beim Senden: cid: – eingebettet, damit jeder das Design sofort sieht. */
  bilder?: { kopf?: string; logo?: string; anruf?: string; whatsapp?: string; karte?: string };
  /** Kopfbild enthält schon Name, Ort und Datum (persönlich erzeugt) → keine Text-Kopfzeile */
  kopfMitText?: boolean;
  /** Signaturbild enthält schon den Namen als Leuchtschrift → Name nicht noch einmal als Text */
  nameImBild?: boolean;
}

/** Eingebettete Bilder: Content-IDs für die Mail. */
export const BILD_CID = { kopf: 'kopf@tirys-mails', logo: 'signatur@tirys-mails', anruf: 'anruf@tirys-mails', whatsapp: 'whatsapp@tirys-mails', karte: 'karte@tirys-mails' };

/** WhatsApp-Chat-Link (wa.me) aus der Handynummer. */
export function waLink(nr: string): string { return `https://wa.me/${telLink(nr).replace(/[^\d]/g, '')}`; }


/** Handynummer für tel:-Links (0161… → +49161…). */
export function telLink(nr: string): string {
  const z = nr.replace(/[^\d+]/g, '');
  return z.startsWith('+') ? z : z.startsWith('00') ? `+${z.slice(2)}` : z.startsWith('0') ? `+49${z.slice(1)}` : z;
}

/** Hat der Text am Ende schon einen Gruß? Dann nicht doppelt grüßen. */
export function schonGegruesst(text: string): boolean {
  // nur die letzten drei Zeilen zählen – „Servus Leute,“ am Anfang ist eine Anrede, kein Abschied
  const zeilen = text.trim().split('\n').map((z) => z.trim()).filter(Boolean).slice(-3);
  return zeilen.some((z) => /^((viele|liebe|beste|herzliche|schöne|sonnige|mit (den )?(besten|freundlichen|herzlichen|lieben))\s+)?(gr[üu](ß|ss)e?n?|gruß|gruss)\b/i.test(z)
    || /^(lg|vg|mfg|bg|hg)\b/i.test(z) || /^bis (dann|bald|später|morgen|nachher|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i.test(z)
    || /^(ciao|cheers|tschüss|tschau|servus|gruß und kuss)\s*[!.,]?$/i.test(z));
}
/** Abschluss-Gruß mit Name (steht in jeder Mail über „KONTAKT“). */
export function grussText(name?: string): string {
  const n = (name ?? '').trim();
  return n ? `Mit freundlichen Grüßen\n${n}` : 'Mit freundlichen Grüßen';
}

/** Signatur als Text (für die Text-Fassung der Mail und schlichte Mails). */
export function signaturText(s?: Partial<Signatur>): string {
  if (!s) return '';
  const z = [s.name, s.strasse, [s.plz, s.ort].filter(Boolean).join(' '), s.mobil ? `Mobil: ${s.mobil.replace(/\s+/g, '')}` : ''].map((x) => (x ?? '').trim()).filter(Boolean);
  return z.length ? `\n\n-- \n${z.join('\n')}` : '';
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export const KOPFBILD = 'https://tiry38.github.io/downloads/mails/post/nachtsee.jpg';
export const LOGOBILD = 'https://tiry38.github.io/downloads/mails/post/kontakt.jpg';
const SPEKTRUM = ['#5fd38a', '#4fc3b8', '#f6c945', '#f59a3c', '#ec5a3f'];
const NACHT = '#07090c';
const GRUND = '#0b0e12';
const LINIE = '#1c2129';
const HELL = '#f3efe8';
const TEXT = '#c3c8d0';
const LEISE = '#7d838d';
const AKZENT = '#f6c945';
const ZITAT_TEXT = '#aab0b9';
const ZITAT_LINIE = '#3a414b';
/** Betreff: warmes Champagner-Gold – hebt sich vom weißen Text ab, weicher als das Bernstein der Links */
const TITEL = '#ecc98f';
const SANS = "-apple-system, 'SF Pro Display', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SF Mono', ui-monospace, Menlo, Consolas, 'Courier New', monospace";

/** Text → Absätze, Links klickbar, „> “-Zitate als Zitat-Block. */
export function absaetze(text: string): string[] {
  return text.replace(/\r/g, '').split(/\n{2,}/).map((a) => a.replace(/\s+$/, '')).filter((a) => a.trim()).map((a) => {
    const zitat = a.split('\n').every((z) => z.startsWith('>'));
    let inhalt = esc(zitat ? a.split('\n').map((z) => z.replace(/^>\s?/, '')).join('\n') : a)
      .replace(/(https?:\/\/[^\s<]+)/g, `<a href="$1" style="color:${AKZENT};text-decoration:underline;text-underline-offset:3px">$1</a>`)
      .replace(/\n/g, '<br>');
    if (zitat) inhalt = `<!--zitat-->${inhalt}`;
    return inhalt;
  });
}

function groesse(n: number) { return n > 1_048_576 ? `${(n / 1_048_576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`; }
const zwei = (n: number) => String(n).padStart(2, '0');

/** Fließender Verlauf durch das Spektrum als n schmale Zellen – geht in jedem Mailprogramm (auch Outlook ohne CSS-Verläufe). */
function verlaufZellen(n: number): string[] {
  const rgb = SPEKTRUM.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  return Array.from({ length: n }, (_, k) => {
    const p = (k / (n - 1)) * (rgb.length - 1), i = Math.min(rgb.length - 2, Math.floor(p)), f = p - i;
    return '#' + rgb[i].map((v, j) => Math.round(v + (rgb[i + 1][j] - v) * f).toString(16).padStart(2, '0')).join('');
  });
}

/** Tirys Zeichen: fünf Lichtbalken (echte Zellen – geht überall). */
function zeichen(hoehe: number, breite: number) {
  const h = [46, 30, 40, 20, 34];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${SPEKTRUM.map((f, i) =>
    `<td width="${breite}" valign="bottom" style="padding-left:${Math.max(2, breite / 2)}px"><div style="width:${breite}px;height:${Math.round(h[i] / 46 * hoehe)}px;background:${f};border-radius:${breite}px;font-size:1px;line-height:1px">&nbsp;</div></td>`).join('')}</tr></table>`;
}

/** Signatur: Anschrift in einer ruhigen Zeile, Nummer groß, Knöpfe „Anrufen“ und „WhatsApp“, leise Fußzeile. */
function signaturBlock(d: VorlageDaten): string {
  const s = d.signatur ?? {};
  const name = (s.name ?? '').trim() || d.vonName;
  const strasse = (s.strasse ?? '').trim();
  const ort = [s.plz, s.ort].map((x) => (x ?? '').trim()).filter(Boolean).join(' ');
  const mobil = (s.mobil ?? '').replace(/\s+/g, '');
  // Knöpfe als Licht auf dem Wasser (Bilder, die ganze Fläche klickbar); ohne Bilder schlichte Text-Links
  const lichtKnopf = (href: string, src: string, alt: string) => `<a href="${esc(href)}" target="_blank" style="display:block;text-decoration:none"><img src="${esc(src)}" width="270" height="75" alt="${esc(alt)}" style="display:block;width:100%;max-width:270px;height:auto;border:0;color:${AKZENT};font:600 15px/75px ${SANS}"></a>`;
  const knoepfe = (m: string) => d.bilder?.anruf && d.bilder?.whatsapp
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:552px"><tr>
        <td width="50%" valign="top" style="padding-right:6px">${lichtKnopf(`tel:${telLink(m)}`, d.bilder.anruf, `Anrufen: ${m}`)}</td>
        <td width="50%" valign="top" style="padding-left:6px">${lichtKnopf(waLink(m), d.bilder.whatsapp, 'WhatsApp')}</td>
      </tr></table>`
    : `<a href="tel:${esc(telLink(m))}" style="color:${AKZENT};text-decoration:none;font:600 15px ${SANS}">Anrufen</a><span style="color:${LEISE}">&nbsp;&nbsp;/&nbsp;&nbsp;</span><a href="${esc(waLink(m))}" style="color:${AKZENT};text-decoration:none;font:600 15px ${SANS}">WhatsApp</a>`;
  const karte = d.bilder?.karte;
  const knoepfeBild = !!(d.bilder?.anruf && d.bilder?.whatsapp);
  const anschrift = [strasse, ort].filter(Boolean).join(', ');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    ${karte
      // Visitenkarte als Bild: Name im Spektrum, Anschrift in Champagner (alt-Text trägt dieselben Daten)
      ? `<tr><td style="font-size:0;line-height:0"><img src="${karte}" width="600" height="100" alt="${esc([name, anschrift].filter(Boolean).join(' – '))}" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${HELL};font:300 26px/1.3 ${SANS}"></td></tr>`
      : `${d.nameImBild ? '' : `<tr><td class="tm-gross" style="font:300 30px/1.1 ${SANS};letter-spacing:-0.7px;color:${HELL};padding-bottom:14px">${esc(name)}</td></tr>`}
    ${anschrift ? `<tr><td style="font:400 16px/1.6 ${SANS};color:${TEXT}">${esc(anschrift)}</td></tr>` : ''}`}
    ${mobil && !knoepfeBild ? `<tr><td style="padding-top:6px;font:300 26px/1.3 ${SANS};letter-spacing:0.2px"><a href="tel:${esc(telLink(mobil))}" style="color:${HELL};text-decoration:none">${esc(mobil)}</a></td></tr>` : ''}
    ${mobil ? `<tr><td style="padding-top:${karte ? 0 : 14}px">${knoepfe(mobil)}</td></tr>` : ''}
    <tr><td style="padding-top:30px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td valign="bottom" style="font:400 12px/1.4 ${SANS};color:${LEISE}">Gesendet mit Tiry&#8217;s Mails</td>
        <td valign="bottom" align="right" width="60">${zeichen(20, 5)}</td>
      </tr></table>
    </td></tr>
  </table>`;
}

/** Ursprungsmail unter der Signatur: Kopfzeile leise, Text gut lesbar mit Linie links, ältere Zitate eine Stufe eingerückt. */
function zitatHtml(zitat: string): string {
  const { kopf, text } = zitatTeile(zitat);
  const link = (t: string) => t.replace(/(https?:\/\/[^\s<]+)/g, `<a href="$1" style="color:${TEXT};text-decoration:underline;text-underline-offset:3px;word-break:break-all">$1</a>`);
  const absatz = (a: string, tiefe: number): string => {
    const zeilen = a.split('\n');
    if (tiefe < 3 && zeilen.every((z) => z.startsWith('>'))) {
      const innen = zeilen.map((z) => z.replace(/^> ?/, '')).join('\n');
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px"><tr>
        <td width="2" bgcolor="${LINIE}" style="background:${LINIE};width:2px;font-size:1px">&nbsp;</td>
        <td style="padding:0 0 0 14px">${innen.split(/\n{2,}/).filter((x) => x.trim()).map((x) => absatz(x, tiefe + 1)).join('')}</td></tr></table>`;
    }
    return `<p style="margin:0 0 14px;font:400 15px/1.65 ${SANS};color:${tiefe ? LEISE : ZITAT_TEXT};word-break:break-word">${link(esc(a)).replace(/\n/g, '<br>')}</p>`;
  };
  const inhalt = text.split(/\n{2,}/).filter((a) => a.trim()).map((a) => absatz(a, 0)).join('');
  return `<tr><td class="tm-rand" style="padding:0 32px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td style="border-top:1px solid ${LINIE};padding:24px 0 14px;font:400 13px/1.55 ${SANS};color:${LEISE}">${kopf.map((k) => esc(k)).join('<br>')}</td></tr>
      <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="2" bgcolor="${ZITAT_LINIE}" style="background:${ZITAT_LINIE};width:2px;font-size:1px">&nbsp;</td>
        <td style="padding:2px 0 0 16px">${inhalt || `<p style="margin:0;font:italic 14px/1.6 ${SANS};color:${LEISE}">(ohne Text)</p>`}</td></tr></table></td></tr>
    </table>
  </td></tr>`;
}

export function vorlageHtml(d: VorlageDaten): string {
  const { eigen, zitat } = trenneZitat(d.text);
  const teile = absaetze(eigen);
  const vorschauText = esc(eigen.replace(/\s+/g, ' ').slice(0, 140));
  const dat = d.datum ?? new Date();
  const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const MONATE_LANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const absender = (d.signatur?.name ?? '').trim() || d.vonName;
  const wohnort = (d.signatur?.ort ?? '').trim();

  const koerper = teile.map((p, i) => p.startsWith('<!--zitat-->')
    ? `<tr><td style="padding:2px 0 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="2" bgcolor="${AKZENT}" style="background:${AKZENT};width:2px;font-size:1px">&nbsp;</td>
        <td style="padding:2px 0 2px 16px;font:italic 15px/1.6 ${SANS};color:${LEISE}">${p.slice(12)}</td></tr></table></td></tr>`
    : `<tr><td class="tm-p${i === 0 ? ' tm-lead' : ''}" style="padding:0 0 20px;font:${i === 0 ? '500 20px/1.5' : '400 16px/1.75'} ${SANS};color:${i === 0 ? HELL : TEXT};letter-spacing:${i === 0 ? '-0.2px' : '0'}">${p}</td></tr>`).join('');

  const links = (d.links ?? []).filter((l) => l.link && l.link !== '#');
  const linkVorschau = (d.links ?? []).filter((l) => !l.link || l.link === '#');
  const dateien = [
    ...links.map((l) => ({ name: l.name, info: `${groesse(l.groesse)} · zum Herunterladen`, href: l.link })),
    ...linkVorschau.map((l) => ({ name: l.name, info: `${groesse(l.groesse)} · zum Herunterladen`, href: '' })),
    ...(d.anhaenge ?? []).filter((a) => !(d.links ?? []).some((l) => l.name === a.name)).map((a) => ({ name: a.name, info: `${groesse(a.groesse)} · im Anhang`, href: '' })),
  ];
  const dateiBlock = dateien.length ? `
    ${dateien.map((f) => `<tr><td style="padding:6px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-left:2px solid ${LINIE}"><tr>
        <td valign="top" style="padding:4px 0 4px 14px">
          <div style="font:600 15px/22px ${SANS};color:${HELL};word-break:break-word">${esc(f.name)}</div>
          <div style="font:13px/1.5 ${SANS};color:${LEISE}">${esc(f.info)}</div>
        </td>
        ${f.href ? `<td width="130" align="right" valign="middle" style="font:600 14px/22px ${SANS}"><a href="${esc(f.href)}" target="_blank" style="color:${AKZENT};text-decoration:none;white-space:nowrap">Herunterladen&nbsp;&rarr;</a></td>` : ''}
      </tr></table></td></tr>`).join('')}
    <tr><td style="font-size:1px;line-height:1px;padding-bottom:14px">&nbsp;</td></tr>` : '';

  return `<!doctype html>
<html lang="de" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(d.betreff)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  :root{color-scheme:dark;supported-color-schemes:dark}
  body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
  table,td{mso-table-lspace:0;mso-table-rspace:0}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}
  a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
  @media (max-width:620px){
    .tm-aussen{padding:0!important}
    .tm-rand{padding-left:22px!important;padding-right:22px!important}
    .tm-titel{font-size:31px!important;line-height:1.08!important}
    .tm-lead{font-size:18px!important}
    .tm-gross{font-size:26px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${NACHT};word-spacing:normal">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${vorschauText}&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NACHT}" style="background:${NACHT}">
<tr><td align="center" class="tm-aussen" style="padding:28px 10px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${GRUND}" bgcolor="${GRUND}">

  ${d.kopfMitText ? '' : `<!-- Kopfzeile (nur wenn das Kopfbild sie nicht schon zeigt) -->
  <tr><td class="tm-rand" style="padding:24px 32px 18px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="bottom"><div style="font:500 17px/1.2 ${SANS};color:${HELL}">${esc(absender)}</div>${wohnort ? `<div style="padding-top:4px;font:400 14px/1.3 ${SANS};color:${LEISE}">${esc(wohnort)}</div>` : ''}</td>
      <td valign="bottom" align="right" style="font:400 14px/1.3 ${SANS};color:${LEISE}">${TAGE[dat.getDay()]}, ${dat.getDate()}. ${MONATE_LANG[dat.getMonth()]} ${dat.getFullYear()}</td>
    </tr></table>
  </td></tr>`}

  <!-- Signatur-Moment: nächtlicher See mit Lichtsäulen (bewegt) -->
  <tr><td bgcolor="${GRUND}" style="background:${GRUND};font-size:0;line-height:0">
    <img src="${d.bilder?.kopf ?? KOPFBILD}" width="600" height="300" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0">
  </td></tr>

  <!-- Überschrift: groß, ohne Beiwerk -->
  <tr><td class="tm-rand" style="padding:36px 64px 30px 32px">
    <div class="tm-titel" style="font:800 42px/1.04 ${SANS};letter-spacing:-1.4px;color:${TITEL}">${esc(d.betreff || 'Neue Nachricht')}</div>
  </td></tr>

  <!-- Text: asymmetrische Spalte (rechts mehr Luft) -->
  <tr><td class="tm-rand" style="padding:0 72px 6px 32px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${koerper}
      ${dateiBlock}
      ${schonGegruesst(eigen) ? '' : `<tr><td style="padding:6px 0 0;font:400 16px/1.65 ${SANS};color:${TEXT}">Mit freundlichen Grüßen<br><span style="color:${HELL}">${esc((d.signatur?.name ?? '').trim() || d.vonName)}</span></td></tr>`}
    </table>
  </td></tr>

  <!-- Signatur: Name als Leuchtschrift über dem Wasser, darunter Anschrift, Nummer und Knöpfe -->
  <tr><td bgcolor="${GRUND}" style="background:${GRUND};font-size:0;line-height:0">
    <img src="${d.bilder?.logo ?? LOGOBILD}" width="600" height="150" alt="Kontakt" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${HELL};font:300 40px/150px ${SANS}">
  </td></tr>
  <tr><td class="tm-rand" style="padding:4px 32px 34px">${signaturBlock(d)}</td></tr>
  ${zitat ? `<!-- Ursprungsmail: erst nach Gruß und Signatur -->
  ${zitatHtml(zitat)}` : ''}

  <!-- Spektrum als Abschluss -->
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;table-layout:fixed"><tr>${verlaufZellen(100).map((f) =>
    `<td width="1%" height="3" bgcolor="${f}" style="background:${f};height:3px;line-height:3px;font-size:0;mso-line-height-rule:exactly"></td>`).join('')}</tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}
