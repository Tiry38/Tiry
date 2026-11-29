# Velo-Mail · Prüfung aller Gratis-Tarife und Bedingungen (Etappe 1)

Stand: **29.11.2026**, alle Seiten an diesem Tag gelesen (teils Firecrawl-Cache vom 27.–28.11.2026).
Entwickler-Dokument. Alles, was Tiry wissen muss, steht später in der App (Assistent, Erklär-Linie).
Jede Zahl wird beim Einbau und vor JEDEM Versand neu geprüft (Selbstheilung, täglicher Check).

## Ergebnis in einem Satz
**Das IONOS-Postfach-Bündel ist der einzige Weg, der kostenlos, ohne Fremd-Logo und in ~1 Stunde 3.000 Mails schafft.**
Alle Gratis-Dienste fallen nach Tirys Regeln raus oder verlangen ausdrückliches Opt-in. **Offener Knackpunkt:** IONOS-AGB 10.5 verlangt für Werbung ebenfalls ein „ausdrückliches Einverständnis“ → schriftliche Bestätigung bei IONOS einholen.

## Versandwege

| Weg | Gratis-Limit | Werbung im Gratis-Tarif? | Fremd-Logo? | Eigene Domain + DKIM | Daten/AV-Vertrag | Ergebnis | Quelle |
|---|---|---|---|---|---|---|---|
| **IONOS-Postfach** (Mail Basic/Business) | 50/h (0–7 Tage), 100/h (8–14), 400/h (15–30), **500/h (> 30)** ab Anlagedatum; kein Tageslimit genannt; Fehler `450 … Mail send limit exceeded` | AGB 10.5: Werbung nur mit **ausdrücklichem Einverständnis**, sonst Sperre des Tarifs. Kein Verbot von Newsletter über Postfächer gefunden | nein | ja, DKIM automatisch (CNAME `s1-ionos`, `s2-ionos`, `s42582890._domainkey`); Absender info@ erlaubt (gleiche Domain, seit 29.01.2024 Pflicht) | Deutschland, bestehender Vertrag | **VERWENDEN** – nach schriftlicher Bestätigung durch IONOS | ionos.com/help/email/general-topics/what-restrictions-apply-to-sending-bulk-emails/ · ionos.de/terms-gtc/terms/ (10.5) · ionos.de/hilfe/e-mail/allgemeine-themen/wichtige-aenderung-fuer-das-versenden-von-e-mails-mit-abweichender-absenderadresse/ · ionos.de/hilfe/domains/mailserver-und-verwandte-records-konfigurieren/e-mail-authentifizierung-mit-dkim/ |
| Brevo | 300/Tag | ja | **ja: „Emails sent from the Free plan always include the Sent with Brevo sticker“** (bei SMTP/API unklar) | ja, Domain-API | EU (FR/DE), DPA in AGB | **NICHT VERWENDEN** (Fremd-Logo); Transaktions-Versand braucht Freischaltung per Ticket | help.brevo.com/hc/en-us/articles/208580669 |
| Mailjet | 200/Tag, 6.000/Monat, max. 1.000 Kontakte | nur mit „explicit and provable consent … confirmed opt-in“ (AUP 1c) | nein bei eigenem HTML | ja | EU (Frankfurt/Belgien), DPA Sinch | **NUR für Double-Opt-in-Kontakte** (Reserve, aus) | mailjet.com/legal/sending-policy/ · documentation.mailjet.com/hc/en-us/articles/19154256993051 |
| Resend | 100/Tag, 3.000/Monat | nur „explicitly opted in“ | unklar/eher nein | ja, 3 Domains, eigener Return-Path | **USA** (SCC/DPF) | **NUR für Double-Opt-in-Kontakte** (Reserve, aus) | resend.com/pricing · resend.com/legal/acceptable-use · resend.com/security/gdpr |
| Mailgun | 100/Tag | Opt-in (Sinch-AUP) | unklar | 1 Domain; ohne Kreditkarte evtl. nur 5 „Authorized Recipients“ | EU-Region wählbar (Gratis unklar) | **NICHT VERWENDEN** | mailgun.com/pricing/ · help.mailgun.com/hc/en-us/articles/217531258 |
| SendPulse SMTP | 12.000/Monat, 50/h | unklar (Tarif heißt „transactional“) | unklar | ja | unklar | Reserve **bitte prüfen** | sendpulse.com/pricing/smtp |
| Mailtrap Sending | 4.000/Monat, 150/Tag, Bulk-Stream | ja | unklar | ja | unklar | Reserve **bitte prüfen** | mailtrap.io/pricing/ |
| SMTP2GO | 1.000/Monat, 200/Tag, 25/h | nur 100 % Opt-in; Gratis „primarily for trial“ | unklar | ja | unklar | NICHT VERWENDEN | smtp2go.com/terms/ |
| Amazon SES | kein dauerhafter Gratistarif | – | – | – | – | NICHT VERWENDEN (kostet) | aws.amazon.com/ses/pricing/ |
| Zoho ZeptoMail | einmalig 10.000 / 6 Monate | **nein, nur transaktional** | – | ja | EU | NICHT VERWENDEN | zoho.com/zeptomail/pricing.html |
| Sender.net | 15.000/Monat | ja | **ja, Pflicht** | keine eigene Domain | unklar | NICHT VERWENDEN | sender.net/pricing/ |
| MailerSend / Postmark / Bird | 500 / 100 / 1.000 pro Monat | teils | unklar | ja | teils USA | NICHT VERWENDEN (zu klein) | mailersend.com/pricing · postmarkapp.com/pricing · bird.com/pricing/email |
| velocenter@t-online.de | 100/Tag | – | – | – | – | NICHT VERWENDEN (aus Prompt) | – |
| info@velo-center.de | – | – | – | – | – | **NIE Versandweg** (nur From/Antwort-an, IMAP nur lesend) | Tiry-Regel |

**Rechnung Bündel** (500/h je Postfach > 30 Tage): 3.000 Empfänger ÷ (6 × 500/h) = **1,0 h**; mit 7 Postfächern ≈ 52 Min, mit 8 ≈ 45 Min.
Postfächer vom 30.11.2026 erreichen 500/h ab **31.12.2026** (Tag 31). Anlagedatum ist per API/IMAP NICHT abrufbar → Tiry bestätigt es im Bündel-Assistenten einmal.
Ob IONOS mehrere Postfächer mit demselben From zusammenzählt: **unklar** → Lasttest mit echter Probe (an Tirys Testadresse) und Vorsichtsbremse bei erstem 450.

## Infrastruktur

| Baustein | Ergebnis | Bewertung | Quelle |
|---|---|---|---|
| IONOS DNS-API | kostenlos für alle Kunden, Header `X-API-Key: <prefix>.<secret>`, Basis `https://api.hosting.ionos.com/dns`, TXT anlegen/ändern, 1.200 Anfragen/h | **VERWENDEN** (DNS nach Tirys „Ja“, mit Vorher/Nachher/Rückgängig) | developer.hosting.ionos.de/docs/dns · ionos.de/hosting/dns-hosting-kostenlos |
| SMTP/IMAP IONOS | smtp.ionos.de 465 SSL / 587 STARTTLS, imap.ionos.de 993 | VERWENDEN | ionos.de/hilfe/e-mail/allgemeine-themen/serverinformationen-fuer-imap-pop3-und-smtp/ |
| Cloudflare Workers Free | 100.000 Anfragen/Tag, D1 Free 100.000 Schreibzeilen/Tag | technisch passend für One-Click-Abmeldung; gewerbliche Nutzung **bitte prüfen** (Self-Serve-Bedingungen nicht im Wortlaut gelesen) | developers.cloudflare.com/workers/platform/limits/ · developers.cloudflare.com/d1/platform/pricing/ |
| GitHub Pages (Bild-Hosting) | 100 GB/Monat Soft-Limit (ein Versand ≈ 6 GB) | **RISKANT**: AUP Abschnitt 10 „primary focus … should not be advertising or promotional marketing“ → Alternative suchen (Etappe 4) | docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits · docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies |
| Google Postmaster Tools API | v2 (v1 wird abgeschaltet), OAuth-Scope `postmaster.traffic.readonly`, SPAM_RATE, AUTH_SUCCESS_RATE, DELIVERY_ERROR_RATE; **keine Domain-Reputation mehr**; Mindestvolumen offiziell nicht genannt | einbauen, aber bei 3.000 Kunden evtl. **keine Daten** → in der App ehrlich anzeigen | developers.google.com/workspace/gmail/postmaster/reference/rest · support.google.com/mail/answer/16594218 |
| Gmail DiscountOffer | kostenlos; mind. eins von description/discountCode/availabilityEnds; description ≤ 45 Zeichen **englisch** („€20 off“); JSON-LD im `<head>` | VERWENDEN | developers.google.com/workspace/gmail/promotab/build-email-annotations |
| Bright Sky (Wetter-Start) | kostenlos, kein Key; DWD-Daten CC BY 4.0, Pflicht „Quelle: Deutscher Wetterdienst“ | VERWENDEN (Etappe 9), Quellenvermerk in der App | brightsky.dev/docs/ · dwd.de/DE/service/rechtliche_hinweise/ |
| Lokale Datenbank | `node:sqlite` in Electron 45.4.1 (Node 24.22, SQLite 3.54) – im Container getestet | VERWENDEN, keine native Zusatz-Bibliothek | eigener Test 29.11.2026 |

## Zustellung (Pflicht, auch unter 5.000/Tag)

| Anforderung | Quelle |
|---|---|
| RFC 8058: `List-Unsubscribe` mit HTTPS-URI + `List-Unsubscribe-Post: List-Unsubscribe=One-Click`, beide von DKIM signiert, POST ohne Cookies, Antwort ohne Umleitung | rfc-editor.org/rfc/rfc8058 |
| Gmail: SPF oder DKIM (ab 5.000/Tag SPF+DKIM+DMARC, One-Click), Spam-Rate < 0,3 %, Ziel < 0,1 %, Abmeldung binnen 48 h | support.google.com/a/answer/81126 |
| Yahoo: keine feste Bulk-Schwelle → One-Click + sichtbarer Abmeldelink, Abmeldung binnen 2 Tagen | senders.yahooinc.com/best-practices/ |
| **Problem IONOS-DKIM:** IONOS signiert selbst; ob dabei `List-Unsubscribe(-Post)` im `h=`-Tag stehen, ist **unklar** → Probe-Mail prüfen (Etappe 4) | – |
| Bounce: 5.1.1/5.1.2/5.1.3/5.2.1 = hart → Sperre; 4xx = weich (3× → Sperre); 5.7.1 = Richtlinie/Spam, NICHT als ungültige Adresse werten; 5.2.2 uneinheitlich → weich behandeln | rfc-editor.org/rfc/rfc5321.txt · rfc-editor.org/rfc/rfc3463.txt |

## Recht (Quellenlage, kein Rechtsrat)

| Punkt | Befund | Folge im Programm | Quelle |
|---|---|---|---|
| § 7 Abs. 3 UWG | 4 Bedingungen: Adresse aus Verkauf · eigene ähnliche Waren · kein Widerspruch · Hinweis bei Erhebung UND jeder Verwendung | Grundlage + Datum + Beleg pro Kontakt; Widerspruchshinweis automatisch in jeder Mail; ohne Grundlage nicht auswählbar | gesetze-im-internet.de/uwg_2004/__7.html |
| **Konflikt AGB** | IONOS 10.5, Mailjet/Mailgun/Resend-AUP verlangen ausdrückliches Opt-in – strenger als § 7 Abs. 3 | Schriftliche Bestätigung bei IONOS; Dienste nur für DOI-Kontakte | siehe oben |
| § 25 TDDDG | BfDI: Zählpixel „regelmäßig einwilligungsbedürftig“; EDSA 2/2023: auch „tracked URLs“ mit Kennungen | Tracking AUS; nur mit Einwilligung pro Person | bfdi.bund.de/DE/Fachthemen/Inhalte/Telemedien/Newsletter.html · edpb.europa.eu (Guidelines 2/2023 Rn. 46–51) |
| Kampagnen-Kennung `?k=jan27` (für alle gleich) | keine Behördenquelle dafür oder dagegen | Standard AUS, in der App „bitte prüfen“ | – |
| Art. 28 DSGVO | AV-Vertrag mit Auftragsverarbeitern | IONOS: bestehender Vertrag prüfen; Dienste: DPA-Link im Assistenten | eur-lex.europa.eu CELEX:32016R0679 |
| § 6 DDG, § 7 Abs. 2 Nr. 3 UWG | Absender klar erkennbar, Werbecharakter nicht verschleiern, gültige Abmeldeadresse | Impressum + Abmeldung als echter Text im Fuß | gesetze-im-internet.de/ddg/__6.html |
