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
  bilder?: { kopf: string; logo: string };
}

/** Eingebettete Bilder: Content-IDs für die Mail. */
export const BILD_CID = { kopf: 'nachtsee@tirys-mails', logo: 'tiry@tirys-mails' };


/** Handynummer für tel:-Links (0161… → +49161…). */
export function telLink(nr: string): string {
  const z = nr.replace(/[^\d+]/g, '');
  return z.startsWith('+') ? z : z.startsWith('00') ? `+${z.slice(2)}` : z.startsWith('0') ? `+49${z.slice(1)}` : z;
}

/** Signatur als Text (für die Text-Fassung der Mail und schlichte Mails). */
export function signaturText(s?: Partial<Signatur>): string {
  if (!s) return '';
  const z = [s.name, s.strasse, [s.plz, s.ort].filter(Boolean).join(' '), s.mobil ? `Mobil: ${s.mobil.replace(/\s+/g, '')}` : ''].map((x) => (x ?? '').trim()).filter(Boolean);
  return z.length ? `\n\n-- \n${z.join('\n')}` : '';
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export const KOPFBILD = 'https://tiry38.github.io/Tiry/mails/post/nachtsee.jpg';
export const LOGOBILD = 'https://tiry38.github.io/Tiry/mails/post/kontakt.jpg';
const SPEKTRUM = ['#5fd38a', '#4fc3b8', '#f6c945', '#f59a3c', '#ec5a3f'];
const NACHT = '#07090c';
const GRUND = '#0b0e12';
const LINIE = '#1c2129';
const HELL = '#f3efe8';
const TEXT = '#c3c8d0';
const LEISE = '#7d838d';
const AKZENT = '#f6c945';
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

/** Tirys Zeichen: fünf Lichtbalken (echte Zellen – geht überall). */
function zeichen(hoehe: number, breite: number) {
  const h = [46, 30, 40, 20, 34];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${SPEKTRUM.map((f, i) =>
    `<td width="${breite}" valign="bottom" style="padding-left:${Math.max(2, breite / 2)}px"><div style="width:${breite}px;height:${Math.round(h[i] / 46 * hoehe)}px;background:${f};border-radius:${breite}px;font-size:1px;line-height:1px">&nbsp;</div></td>`).join('')}</tr></table>`;
}

/** Signatur als Datenblatt: Name groß und leicht, Spektrum-Haarlinie, Zeilen mit Haarlinien (Anschrift · Mobil), Fußzeile. */
function signaturBlock(d: VorlageDaten): string {
  const s = d.signatur ?? {};
  const name = (s.name ?? '').trim() || d.vonName;
  const strasse = (s.strasse ?? '').trim();
  const ort = [s.plz, s.ort].map((x) => (x ?? '').trim()).filter(Boolean).join(' ');
  const mobil = (s.mobil ?? '').replace(/\s+/g, '');
  const haarlinie = `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${SPEKTRUM.map((f) =>
    `<td width="16" height="2" bgcolor="${f}" style="background:${f};width:16px;height:2px;font-size:1px;line-height:2px;mso-line-height-rule:exactly">&nbsp;</td><td width="4" style="font-size:1px">&nbsp;</td>`).join('')}</tr></table>`;
  const zeile = (etikett: string, inhalt: string) => `<tr>
      <td width="104" valign="top" style="border-top:1px solid ${LINIE};padding:15px 0 14px;font:600 10px/22px ${MONO};letter-spacing:2.2px;text-transform:uppercase;color:${AKZENT}">${etikett}</td>
      <td valign="top" style="border-top:1px solid ${LINIE};padding:15px 0 14px;font:400 15px/22px ${SANS};color:${HELL}">${inhalt}</td>
    </tr>`;
  const zeilen = [
    strasse || ort ? zeile('Anschrift', [strasse, ort].filter(Boolean).map(esc).join(`<span style="color:${LEISE}">&nbsp;&middot;&nbsp;</span>`)) : '',
    mobil ? zeile('Mobil', `<a href="tel:${esc(telLink(mobil))}" style="color:${HELL};text-decoration:none;font-weight:600;letter-spacing:0.3px">${esc(mobil)}</a>&nbsp;&nbsp;<a href="tel:${esc(telLink(mobil))}" style="color:${AKZENT};text-decoration:none;font:600 10px/22px ${MONO};letter-spacing:2px;text-transform:uppercase">Anrufen&nbsp;&rarr;</a>`) : '',
  ].join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td class="tm-gross" style="font:200 36px/1.05 ${SANS};letter-spacing:-1.2px;color:${HELL};padding-bottom:16px">${esc(name)}</td></tr>
    <tr><td style="padding-bottom:22px">${haarlinie}</td></tr>
    ${zeilen ? `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${zeilen}
      <tr><td colspan="2" style="border-top:1px solid ${LINIE};font-size:1px;line-height:1px">&nbsp;</td></tr></table></td></tr>` : ''}
    <tr><td style="padding-top:26px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td valign="bottom" style="font:500 10px/1.4 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${LEISE}">Gesendet mit Tiry&#8217;s Mails</td>
        <td valign="bottom" align="right" width="60">${zeichen(22, 5)}</td>
      </tr></table>
    </td></tr>
  </table>`;
}

export function vorlageHtml(d: VorlageDaten): string {
  const teile = absaetze(d.text);
  const vorschauText = esc(d.text.replace(/\s+/g, ' ').slice(0, 140));
  const dat = d.datum ?? new Date();
  const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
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
    <tr><td style="padding:14px 0 10px;font:600 11px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${LEISE}">${dateien.length === 1 ? 'Datei' : `${dateien.length} Dateien`}</td></tr>
    ${dateien.map((f, i) => `<tr><td style="border-top:1px solid ${LINIE};padding:14px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="34" valign="top" style="font:600 12px/22px ${MONO};color:${AKZENT}">${zwei(i + 1)}</td>
        <td valign="top">
          <div style="font:600 16px/22px ${SANS};color:${HELL};word-break:break-word">${esc(f.name)}</div>
          <div style="font:12px/1.5 ${MONO};color:${LEISE};padding-top:3px">${esc(f.info)}</div>
        </td>
        ${f.href ? `<td width="130" align="right" valign="top" style="font:700 13px/22px ${SANS}"><a href="${esc(f.href)}" target="_blank" style="color:${AKZENT};text-decoration:none;white-space:nowrap">Herunterladen&nbsp;&rarr;</a></td>` : ''}
      </tr></table></td></tr>`).join('')}
    <tr><td style="font-size:1px;line-height:1px;padding-bottom:8px">&nbsp;</td></tr>` : '';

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

  <!-- Kopfzeile: Absender links, Datum als Zifferblatt rechts (große Tageszahl, Wochentag/Monat in Maschinenschrift) -->
  <tr><td class="tm-rand" style="padding:24px 32px 20px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle">
        <div style="font:500 16px/1.2 ${SANS};letter-spacing:-0.1px;color:${HELL}">${esc(absender)}</div>
        ${wohnort ? `<div style="padding-top:6px;font:500 10px/1 ${MONO};letter-spacing:2.2px;text-transform:uppercase;color:${LEISE}">${esc(wohnort)}</div>` : ''}
      </td>
      <td valign="middle" align="right">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle" align="right" style="padding-right:14px">
            <div style="font:600 10px/1 ${MONO};letter-spacing:2.2px;text-transform:uppercase;color:${AKZENT}">${TAGE[dat.getDay()]}</div>
            <div style="padding-top:6px;font:500 10px/1 ${MONO};letter-spacing:2.2px;text-transform:uppercase;color:${LEISE}">${MONATE[dat.getMonth()]} &middot; ${dat.getFullYear()}</div>
          </td>
          <td valign="middle" style="border-left:1px solid ${LINIE};padding-left:14px;font:200 36px/1 ${SANS};letter-spacing:-1.2px;color:${HELL}">${zwei(dat.getDate())}</td>
        </tr></table>
      </td>
    </tr></table>
  </td></tr>

  <!-- Signatur-Moment: nächtlicher See mit Lichtsäulen (bewegt) -->
  <tr><td bgcolor="${GRUND}" style="background:${GRUND};font-size:0;line-height:0">
    <img src="${d.bilder?.kopf ?? KOPFBILD}" width="600" height="300" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0">
  </td></tr>

  <!-- Überschrift wie in einem Magazin: Bernstein-Linie, Kennung, riesiger Titel -->
  <tr><td class="tm-rand" style="padding:34px 64px 0 32px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="48" valign="middle"><div style="width:48px;height:2px;background-color:${AKZENT};font-size:0;line-height:0;mso-line-height-rule:exactly">&nbsp;</div></td>
      <td style="padding-left:12px;font:600 11px/1 ${MONO};letter-spacing:2.4px;text-transform:uppercase;color:${AKZENT}">Nachricht</td>
    </tr></table>
  </td></tr>
  <tr><td class="tm-rand" style="padding:16px 64px 30px 32px">
    <div class="tm-titel" style="font:800 42px/1.04 ${SANS};letter-spacing:-1.4px;color:${HELL}">${esc(d.betreff || 'Neue Nachricht')}</div>
  </td></tr>

  <!-- Text: asymmetrische Spalte (rechts mehr Luft) -->
  <tr><td class="tm-rand" style="padding:0 72px 6px 32px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${koerper}
      ${dateiBlock}
    </table>
  </td></tr>

  <!-- Signatur: Tiry-Logo als Lichtschrift am Wasser, darunter die Daten -->
  <tr><td style="padding:18px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${LINIE};font-size:1px;line-height:1px">&nbsp;</td></tr></table></td></tr>
  <tr><td bgcolor="${GRUND}" style="background:${GRUND};font-size:0;line-height:0">
    <img src="${d.bilder?.logo ?? LOGOBILD}" width="600" height="190" alt="Kontakt" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${HELL};font:300 40px/190px ${SANS}">
  </td></tr>
  <tr><td class="tm-rand" style="padding:4px 32px 34px">${signaturBlock(d)}</td></tr>

  <!-- Spektrum als Abschluss -->
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>${SPEKTRUM.map((f) =>
    `<td width="20%" height="3" bgcolor="${f}" style="background:${f};height:3px;line-height:3px;font-size:1px;mso-line-height-rule:exactly">&nbsp;</td>`).join('')}</tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}
