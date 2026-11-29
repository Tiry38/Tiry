// Sortierung nach dem Muster der führenden Mail-Programme (Apple Mail „Primär / Transaktionen / Updates / Werbung“,
// HEY „Imbox / Paper Trail / Feed“, Superhuman „Important / Other“):
//  • Posteingang = Primär: Persönliches, Wichtiges und alles Zeitkritische
//  • Belege: Bestellungen, Versand, Rechnungen, Rücksendungen – raus aus dem Posteingang, nie gelöscht
//  • Updates: Newsletter und übrige Benachrichtigungen – raus aus dem Posteingang
//  • Zeitkritisches (Mahnung, Zahlung fällig, Paket heute, Codes, Termine) bleibt IMMER im Posteingang (wie bei Apple)

const ZEITKRITISCH = [
  'mahnung', 'zahlungserinnerung', 'zahlungsaufforderung', 'fällig', 'faellig', 'letzte erinnerung', 'inkasso', 'frist',
  'heute zugestellt', 'wird heute', 'zustellung heute', 'heute geliefert', 'abholbereit', 'zur abholung', 'abholstation',
  'termin', 'terminbestätigung', 'terminerinnerung', 'bestätigungscode', 'sicherheitscode', 'einmalcode', 'verifizierungscode',
  'anmeldecode', 'tan', 'bitte bestätigen', 'storniert', 'fehlgeschlagen', 'abgelehnt', 'nicht zugestellt', 'zustellversuch',
];

const BELEG = [
  'bestellung', 'bestellbestätigung', 'bestellt', 'auftragsbestätigung', 'versand', 'versendet', 'versandbestätigung',
  'unterwegs', 'lieferung', 'lieferzeit', 'zustellung', 'sendung', 'paket', 'rechnung', 'beleg', 'quittung', 'kassenbon',
  'zahlungsbestätigung', 'zahlungseingang', 'buchung', 'buchungsbestätigung', 'ticket', 'rücksendung', 'ruecksendung', 'retoure',
  'erstattung', 'gutschrift', 'kontoauszug', 'abbuchung', 'order', 'receipt', 'invoice', 'shipped', 'delivery', 'your order',
];

function enthaeltWort(text: string, woerter: string[]): string | null {
  const t = text.toLowerCase();
  for (const w of woerter) {
    // kurze Wörter nur als ganzes Wort („tan“ nicht in „Standort“)
    const re = new RegExp(`(^|[^a-zäöüß])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${w.length <= 5 ? '(?![a-zäöüß])' : ''}`, 'i');
    if (re.test(t)) return w;
  }
  return null;
}

/** Zeitkritisch → bleibt im Posteingang, egal welcher Bereich. */
export function zeitkritisch(text: string): string | null { return enthaeltWort(text, ZEITKRITISCH); }

/** Beleg (Bestellung, Versand, Rechnung …)? */
export function beleg(text: string): string | null { return enthaeltWort(text, BELEG); }

// Tirys Wunsch: Versand- und Bestell-Mails (egal welcher Versanddienst) verschiebt/löscht er selbst → bleiben im Posteingang.
// Nur eindeutige Wendungen – „kostenloser Versand“ in Werbung zählt nicht.
const VERSAND_BESTELLUNG = [
  'bestellbestätigung', 'bestellbestaetigung', 'auftragsbestätigung', 'auftragsbestaetigung', 'ihre bestellung', 'deine bestellung',
  'bestellnummer', 'bestellung eingegangen', 'bestellung bestätigt', 'bestellung ist', 'bestellung wurde', 'versandbestätigung',
  'versandbestaetigung', 'wurde versendet', 'wurde verschickt', 'ist unterwegs', 'sind unterwegs', 'auf dem weg zu dir', 'auf dem weg zu ihnen',
  'sendungsnummer', 'sendungsverfolgung', 'ihre sendung', 'deine sendung', 'ihr paket', 'dein paket', 'paket kommt', 'zustellung',
  'zugestellt', 'zustellversuch', 'lieferung', 'voraussichtliche lieferung', 'lieferdatum', 'tracking', 'trackingnummer', 'abholbereit',
  'packstation', 'paketshop', 'your order', 'order confirmation', 'has shipped', 'shipped', 'out for delivery', 'delivered',
];
/** Versand-Info oder Bestellung? Dann bleibt die Mail im Posteingang (nie automatisch weg). */
export function versandOderBestellung(text: string): string | null { return enthaeltWort(text, VERSAND_BESTELLUNG); }
/** Wörter für Gmail-Regeln: Mails mit diesen Wörtern fasst eine Regel nie an. */
export const VERSAND_REGEL_WOERTER = ['Bestellbestätigung', 'Auftragsbestätigung', 'Versandbestätigung', 'Bestellnummer', 'Sendungsnummer',
  'Sendungsverfolgung', 'versendet', 'unterwegs', 'Zustellung', 'zugestellt', 'Lieferung', 'Paket', 'Tracking', 'shipped', 'order'];

/** Absender-Adresse eines Automaten (no-reply, versand@, rechnung@ …)? */
export function maschinenAbsender(adresse: string): boolean {
  const lokal = (adresse.split('@')[0] ?? '').toLowerCase();
  return /^(no-?reply|do-?not-?reply|donotreply|noreply|bestell|versand|order|shipping|ship|rechnung|invoice|billing|auto|notification|benachrichtigung|kundenservice|service|support|info|mailer|bounce|tracking|lieferung|delivery|receipt|payment|zahlung)/.test(lokal);
}
