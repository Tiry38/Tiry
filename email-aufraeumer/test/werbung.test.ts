import { describe, it, expect } from 'vitest';
import { ermittleSignale } from '../src/core/signals';
import { stufeSignale } from '../src/core/pipeline';
import type { Mail } from '../src/core/types';

const mail = (from: string, subject: string, snippet: string, extra: Record<string, string> = {}): Mail =>
  ({ id: 'x', threadId: 'x', labelIds: ['INBOX', 'UNREAD'], snippet, internalDate: 0, headers: { from, subject, ...extra } } as any);
const kat = (m: Mail) => stufeSignale(m, ermittleSignale(m, null)).kategorie;

describe('Getarnte Werbung', () => {
  it('Umfrage-Panel mit persönlicher Anrede ist Werbung (GfK)', () => {
    expect(kat(mail('GfK Digital Trends <service@digitaltrends.gfk.com>', 'Sie erhalten zusätzliche Punkte!', 'Hallo Kevin Thirolf, vielen Dank, dass du ein aktives Mitglied bist'))).toBe('werbung');
    expect(kat(mail('GfK Digital Trends <service@digitaltrends.gfk.com>', 'Jetzt Extrapunkte verdienen!', 'Hallo Kevin, Ihre Meinung zählt! Wir laden Sie ein'))).toBe('werbung');
  });
  it('Massenversand ohne Werbewörter ist Newsletter', () => {
    expect(kat(mail('Firma <hallo@firma.de>', 'Neues aus dem Oktober', 'Hallo Kevin, hier unsere Themen', { 'feedback-id': '123:abc:esp' }))).toBe('newsletter');
  });
  it('echte persönliche Mails bleiben persönlich', () => {
    expect(kat(mail('Mama <mama.t@web.de>', 'Sonntag', 'Hallo Kevin, kommst du zum Essen? Ich hab Rabatt beim Metzger bekommen'))).toBe('persoenlich');
    expect(kat(mail('Stefan <stefan@werkstatt-mueller.de>', 'Termin morgen', 'Hi Kevin, passt dir 10 Uhr? Das Angebot schicke ich nach'))).toBe('persoenlich');
    expect(kat(mail('Kunde <k@salesforce-firma.de>', 'Rückfrage', 'Hallo, wie ist der Stand?'))).toBe('persoenlich');
  });
  it('Umfrage-Panels und Shop-Werbung (GfK, NIQ, Bosch-Shop)', () => {
    expect(kat(mail('GfK Digital Trends <service@digitaltrends.gfk.com>', 'Willkommen bei Digital Trends!', 'Gfk Logo Hallo Kevin Thirolf, Danke für Ihr Interesse'))).toBe('werbung');
    expect(kat(mail('Hallo von NIQ-GfK <hello@niq-gfk.com>', 'Aktivieren Sie Ihren NIQ-GfK Account', 'Bestätigen Sie Ihre Email-Adresse durch Eingabe'))).toBe('werbung');
    expect(kat(mail('Bosch eBike Systems <news@bosch-ebike.com>', 'Jetzt im Shop: Flow+ und ConnectModule', 'Flow+ 24 Monate Sollte diese Nachricht nicht'))).toBe('werbung');
    expect(kat(mail('Stefan <stefan@werkstatt-mueller.de>', 'Ersatzteil', 'Hi Kevin, das Teil ist im Shop bestellt, kommt Montag'))).toBe('persoenlich');
  });
  it('Kleinanzeigen-Anfragen sind Menschen, kein Betrug', () => {
    expect(kat(mail('Max über eBay Kleinanzeigen <interessent-lgmz4zqdrjwb0@mail.ebay-kleinanzeigen.de>', 'Nutzer-Anfrage zu deiner Anzeige "E-Bike Stevens"', 'Hallo, ist das noch da?'))).toBe('persoenlich');
    expect(kat(mail('sinan über Kleinanzeigen <anbieter-dckw3p1b7z7vv@mail.kleinanzeigen.de>', 'Re: Nutzer-Anfrage zu deiner Anzeige "Katze"', 'Ja gerne'))).toBe('persoenlich');
    expect(kat(mail('eBay Kleinanzeigen <service@paypal-sicher.ru>', 'Konto gesperrt', 'Jetzt bestätigen'))).toBe('phishing');
  });
});
