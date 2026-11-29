// Stufe 1 – Signale aus Labels und Headern.
import type { Mail, Signale } from './types';
import { basisDomain, parseAdresse, parseAuthResults, parseListUnsubscribe } from './headers';

/** Marken, die gern im Anzeigenamen gefälscht werden → erlaubte Anfänge der echten Basis-Domain
 *  (z. B. „paypal.“ passt auf paypal.de/paypal.com, nicht auf paypal-sicherheit.com). */
export const MARKEN: Record<string, string[]> = {
  paypal: ['paypal.'], amazon: ['amazon.', 'amazonses.'], sparkasse: ['sparkasse', 's-'], volksbank: ['volksbank', 'vrbank', 'vr.'],
  'deutsche bank': ['db.', 'deutsche-bank.'], commerzbank: ['commerzbank.'], postbank: ['postbank.'], ing: ['ing.', 'ing-diba.'],
  n26: ['n26.'], comdirect: ['comdirect.'], dkb: ['dkb.'], dhl: ['dhl.'], 'deutsche post': ['deutschepost.', 'dhl.'],
  dpd: ['dpd.'], hermes: ['hermes', 'myhermes.'], gls: ['gls-', 'gls.'], ups: ['ups.'], apple: ['apple.', 'icloud.'],
  microsoft: ['microsoft.', 'outlook.', 'live.', 'office.'], netflix: ['netflix.'], telekom: ['telekom.', 't-online.'],
  vodafone: ['vodafone.'], ebay: ['ebay.', 'ebay-kleinanzeigen.', 'kleinanzeigen.'], google: ['google.', 'youtube.'], elster: ['elster.'], finanzamt: ['elster.', 'finanzamt'],
  dazn: ['dazn.'], disney: ['disney', 'disneyplus.'], spotify: ['spotify.'], klarna: ['klarna.'],
};

const DRINGLICH = [
  'konto gesperrt', 'konto wurde gesperrt', 'eingeschränkt', 'verifizieren', 'bestätigen sie ihre', 'ungewöhnliche aktivität',
  'sicherheitswarnung', 'letzte mahnung', 'zahlung fehlgeschlagen', 'sofort handeln', 'innerhalb von 24 stunden', 'verify your account',
  'account suspended', 'unusual activity', 'paket konnte nicht zugestellt', 'zollgebühr', 'gewonnen', 'passwort läuft ab',
];

/** Werbung, Umfragen, Punkte-Programme – auch wenn sie persönlich anreden („Hallo Kevin …“). */
const WERBUNG_STARK = [
  'punkte', 'extrapunkte', 'prämie', 'praemie', 'gutschein', 'rabatt', 'umfrage', 'meinung zählt', 'ihre meinung', 'deine meinung',
  'gewinnspiel', 'cashback', 'black friday', 'cyber monday', 'sale', 'jetzt sichern', 'nur heute', 'nur noch heute', 'gratis',
  'sonderangebot', 'aktionscode', 'rabattcode', 'gutscheincode', 'teilnehmen und', 'jetzt teilnehmen', 'belohnung', 'vorteilspreis',
  'jetzt im shop', 'jetzt shoppen', 'jetzt entdecken', 'neu im sortiment', 'nur für kurze zeit', 'angebote der woche', 'deal of the week',
];
/** Umfrage-/Meinungs-Panels: verdienen an Tirys Daten – immer Werbung, auch bei „Willkommen“ oder „Konto aktivieren“. */
const PANEL = /(^|[.@-])(gfk|niq|nielsen|yougov|toluna|marketagent|ipsos|kantar|lifepoints|meinungsplatz|mingle|surveymonkey|swagbucks|entgeltpanel|opinion|umfragen?|panel)([.@-]|$)/i;
const WERBUNG_SCHWACH = ['angebot', 'newsletter', 'neuheiten', 'entdecke', 'entdecken sie', 'exklusiv', 'bonus', 'deal', 'verdienen', 'gewinnen', 'kostenlos', '%'];
const FREEMAIL = /^(gmail|googlemail|web|gmx|t-online|outlook|hotmail|live|yahoo|icloud|me|freenet|posteo|mail|aol|arcor|online|vodafone|1und1|magenta)\./i;

export function werbeWoerter(text: string): { stark: string[]; schwach: string[] } {
  const t = text.toLowerCase();
  // kurze Wörter nur als ganzes Wort („sale“ nicht in „Salesforce“), längere auch mit Endung („Gutscheine“)
  const wort = (w: string) => (w === '%' ? /\d\s?%/.test(t)
    : new RegExp(`(^|[^a-zäöüß])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${w.length <= 6 ? '(?![a-zäöüß])' : ''}`, 'i').test(t));
  return { stark: WERBUNG_STARK.filter(wort), schwach: WERBUNG_SCHWACH.filter(wort) };
}

export function dringlichkeit(text: string): string[] {
  const t = text.toLowerCase();
  return DRINGLICH.filter((w) => t.includes(w));
}

function enthaeltMarkeDomain(domain: string, teile: string[]): boolean {
  const d = basisDomain(domain);
  return teile.some((t) => d.startsWith(t));
}

export function ermittleSignale(mail: Mail, historie: { anzahl: number; gelesen: number } | null): Signale {
  const h = mail.headers;
  const von = parseAdresse(h['from']);
  const labels = new Set(mail.labelIds);
  const kategorieLabel = labels.has('CATEGORY_PROMOTIONS') ? 'promotions'
    : labels.has('CATEGORY_SOCIAL') ? 'social'
    : labels.has('CATEGORY_UPDATES') ? 'updates'
    : labels.has('CATEGORY_FORUMS') ? 'forums'
    : labels.has('CATEGORY_PERSONAL') ? 'personal' : null;
  const auth = parseAuthResults(h['authentication-results']);
  const authFehler = auth.dmarc === 'fail' || auth.dkim === 'fail' || auth.spf === 'fail';

  const merkmale: string[] = [];
  const nameKlein = von.name.toLowerCase();
  // Anzeigename enthält eine andere E-Mail-Adresse als den echten Absender
  const nameMail = nameKlein.match(/[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})/);
  if (nameMail && basisDomain(nameMail[1]) !== basisDomain(von.domain)) {
    merkmale.push(`Anzeigename zeigt ${nameMail[0]}, gesendet aber von ${von.domain}`);
  }
  // Anzeigename gibt sich als Marke aus, Domain passt nicht
  for (const [marke, teile] of Object.entries(MARKEN)) {
    const re = new RegExp(`(^|[^a-z])${marke.replace(/ /g, '\\s*')}([^a-z]|$)`, 'i');
    if (re.test(nameKlein) && !enthaeltMarkeDomain(von.domain, teile)) {
      merkmale.push(`Anzeigename „${von.name}“ passt nicht zur Domain ${von.domain}`);
      break;
    }
  }
  const replyTo = h['reply-to'] ? parseAdresse(h['reply-to']) : null;
  const replyToAndereDomain = !!replyTo && !!replyTo.domain && basisDomain(replyTo.domain) !== basisDomain(von.domain);

  const massenversand = !!(h['feedback-id'] || h['x-csa-complaints'] || h['x-campaign'] || h['x-mailgun-tag'] || h['x-sg-eid'] || h['x-mc-user'] || h['x-mailjet-campaign'] || h['list-help']
    || /mailchimp|sendgrid|mailjet|rapidmail|cleverreach|brevo|sendinblue|newsletter2go|klaviyo|salesforce|exacttarget|emarsys|inxmail|optivo|episerver|mailingwork|acoustic|selligent|braze/i.test(h['x-mailer'] ?? '')
    || /^(newsletter|news|marketing|mailing|angebote|aktion|promo|umfrage|survey|panel|info-?mail)[@.+-]/i.test(von.adresse));
  const ww = werbeWoerter(`${h['subject'] ?? ''} ${mail.snippet}`);
  const panel = PANEL.test(von.domain) || PANEL.test(von.adresse.split('@')[0] ?? '') || /\b(gfk|niq|yougov|toluna|marketagent)\b/i.test(von.name);
  return {
    panel,
    massenversand,
    werbeWoerter: [...ww.stark, ...(massenversand || ww.stark.length ? ww.schwach : [])],
    freemail: FREEMAIL.test(von.domain),
    absender: von.adresse,
    domain: von.domain,
    anzeigename: von.name,
    betreff: h['subject'] ?? '',
    gmailSpam: labels.has('SPAM'),
    kategorieLabel,
    listUnsubscribe: parseListUnsubscribe(h['list-unsubscribe'], h['list-unsubscribe-post']),
    bulk: /\b(bulk|list|junk)\b/i.test(h['precedence'] ?? ''),
    auth,
    authFehler,
    phishingMerkmale: merkmale,
    replyToAndereDomain,
    historie,
  };
}
