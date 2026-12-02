// Feste Sortierung für Mails vom Velocenter Hessert (Tirys Arbeitgeber) – Tirys Wunsch vom 02.12.2026:
//   Lohnabrechnungen & Co. → „Velocenter Abrechnungen“, Stunden-/Zeitauszüge → „Velocenter Zeiten“,
//   alles andere vom Velocenter (auch die Newsletter) → „Velocenter“.
// Newsletter: Tiry schickt sich zum Prüfen oft mehrere Fassungen – nur die letzte bleibt, ältere mit gleichem Betreff
// kommen in den Papierkorb (30 Tage zurückholbar).

export const VC_ABRECHNUNGEN = 'Velocenter Abrechnungen';
export const VC_ZEITEN = 'Velocenter Zeiten';
export const VC_ORDNER = 'Velocenter';

export type VcArt = 'abrechnung' | 'zeit' | 'newsletter' | 'sonst';

/** Absender gehört zum Velocenter? (Laden-Mail bei T-Online, eigene Domain, Newsletter über rapidmail) */
export function istVelocenter(absender: string): boolean {
  const a = absender.toLowerCase().trim();
  return a === 'velocenter@t-online.de' || /@velo-?center\.de$/.test(a) || /^velocenter[\w.-]*@rapidmail\.de$/.test(a);
}

export function istVcNewsletter(absender: string, betreff: string): boolean {
  return /@rapidmail\.de$/i.test(absender) || /^\s*(newsletter|neuigkeiten)\b/i.test(betreff);
}

const MONAT = '(jan|feb|m(ä|ae|a)r|apr|mai|jun|jul|aug|sep|okt|nov|dez)[a-zä]*\\.?';
// Lohn: „Lohnabrechnung Juni 26“, „Lohnnachweise“, „Lohnsteuerbescheinigung 24+25“, „Abrechnung Aug 25“, Dateien „Jan 26.pdf“, „Lohnabrechnung 09-25 Kevin.pdf“
const LOHN = /lohn|gehalt|entgelt|verdienst|abrechnung|steuerunterlagen/i;
const NUR_MONAT = new RegExp(`^\\s*(${MONAT}\\s*[+&und ]*)+\\s*\\d{2}(\\d{2})?\\s*(\\.pdf)?\\s*$`, 'i');
// Zeiten: Zeiterfassungs-Scans („Neues Dokument.pdf (ABBYY …)“), „Arbeitszeit“, „Stunden“, „std“, „AZ“, „Kontoauszug“ (Arbeitszeit-Konto)
const ZEIT = /arbeitszeit|stunden|zeitkonto|kontoauszug|monatsübersicht|monatsuebersicht|abbyy|neues dokument|^\s*(std\.?|az)\s*$/i;

/** Ordner für eine Velocenter-Mail – null, wenn sie nicht vom Velocenter ist. dateien = Namen der Anhänge. */
export function velocenterArt(absender: string, betreff: string, dateien: string[]): VcArt | null {
  if (!istVelocenter(absender)) return null;
  if (istVcNewsletter(absender, betreff)) return 'newsletter';
  const teile = [betreff, ...dateien];
  if (teile.some((t) => ZEIT.test(t))) return 'zeit';
  if (teile.some((t) => LOHN.test(t) || NUR_MONAT.test(t))) return 'abrechnung';
  return 'sonst';
}

export function vcOrdner(art: VcArt): string {
  return art === 'abrechnung' ? VC_ABRECHNUNGEN : art === 'zeit' ? VC_ZEITEN : VC_ORDNER;
}

/** Gleiche Newsletter-Ausgabe? (Betreff ohne Groß/Klein, Leerzeichen und Fwd/WG-Vorsätze) */
export function gleicheAusgabe(a: string, b: string): boolean {
  const n = (s: string) => s.replace(/^\s*((fwd?|wg|aw|re)\s*:\s*)+/i, '').replace(/\s+/g, ' ').trim().toLowerCase();
  return !!n(a) && n(a) === n(b);
}
