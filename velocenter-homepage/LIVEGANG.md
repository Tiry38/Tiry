# Livegang www.velo-center.de

**Erledigt 28.11.2026:** DNS bei IONOS umgestellt (4× A @ 185.199.108–111.153, CNAME www → tiry38.github.io; Mail/rapidmail unverändert), `CNAME` im Web-Repo, HTTPS-Zertifikat aktiv, `BILD_BASIS = BASIS`. Bilder-Agent + Admin-Chat löschen `CNAME` nicht mehr (Tiry-Repo `main` 20bba51). Offen: „Enforce HTTPS“ (Tiry), Google Search Console, Unternehmensprofil-Link, danach Coco kündigen.

Stand 13.11.2026. Die Live-Fassung baut `python3 tools/live_bauen.py` aus dem Prototyp (`index.html`).
Der Prototyp bleibt unverändert, Änderungen immer dort machen und neu bauen.

## Schon erledigt (ohne Tiry)
- Bau-Skript `tools/live_bauen.py`: vollständiger HTML-Kopf, Google darf die Seite finden,
  Prototyp-Knopf, Seite „Prototyp-Infos“ und Admin-Zugang raus, nur benutzte Bilder (ca. 91 MB).
- Favicon, Apple-Symbol und Vorschaubild für WhatsApp/Facebook (`live/`).
- `CNAME` (www.velo-center.de), `robots.txt`, `sitemap.xml`, `404.html`.
- Weiterleitungen der alten Coco-Adressen: /service, /hersteller, /isy-experte, /isy-treffen,
  /e-dreiraeder, /kontakt, /impressum, /datenschutz, /velocenter, /blog, /legal/imprint,
  /legal/privacy, /legal/accessibility → passender Bereich der neuen Seite. Alles andere → Startseite.
- Datenschutzerklärung (13.11.2026): eRecht24-Text (Sie-Form) eingebaut, ergänzt um GitHub/USA, Formulare, WhatsApp,
  Browser-Speicher, Links, Aufsichtsbehörde RLP; Firebase-Absatz setzt das Bau-Skript ein. Analyse-Sätze des Generators korrigiert (wir haben keine).
- Getestet: alle Bereiche am PC und Handy, keine Fehler, keine fehlenden Dateien, kein Überlauf.

## Braucht Tiry / Stefan
1. **Coco-Vertrag (Schlütersche):** Laufzeit und Kündigungsfrist. Erst nach dem Umzug kündigen.
   Klären, wem die Ladenfotos gehören.
2. **IONOS-Zugang:** Wer kann sich bei IONOS anmelden (Domain velo-center.de)? Passwörter nie an Claude.
3. **Datenschutzerklärung:** eRecht24 erledigt; etwa jährlich neu erzeugen. Claude ist kein Rechtsberater.
   GitHub (13.11.2026 geprüft): DPF-zertifiziert (Liste: aktiv, Teilnehmer 6174). **Einen AV-Vertrag (DPA) gibt es nur für
   Bezahl-/Firmenkunden** (Team, Enterprise), nicht für GitHub Free. Restrisiko bleibt; Alternative: Hosting bei IONOS mit AV-Vertrag.
   Firebase: Data Processing and Security Terms sind Teil der Firebase-Bedingungen (mit dem Projekt angenommen).
4. **Herstellerbilder/Logos** über die Händlerportale freigeben lassen.
5. **Freigabe** für ein neues öffentliches GitHub-Repo nur für die Webseite (z. B. `Tiry38/velo-center-web`).
   GitHub Pages ist bei privaten Repos nur im Bezahl-Tarif möglich.

## Stand der Antworten (13.11.2026)
- Coco: laut Tiry vermutlich jederzeit kündbar – im Vertrag bestätigen. Fotorechte klären (wer hat fotografiert?).
- IONOS: Zugang hat Stefan. Umstellung macht Tiry im Laden mit Stefans Daten zusammen mit Claude (Claude sieht keine Passwörter).
- Datenschutz: eRecht24-Text eingebaut (13.11.). Rechtsform „Einzelunternehmer“ vs. „e.K.“ mit Stefan klären.
- Web-Repo: Tiry hat zugestimmt. Anlegen muss Tiry selbst (GitHub → New repository → `velo-center-web`, Public, leer), dann pusht Claude.

## Ablauf am Umzugstag
1. Claude baut die Live-Fassung und legt sie ins neue Repo, GitHub Pages an (Branch `main`, Wurzel).
2. Testadresse prüfen: `https://tiry38.github.io/<repo>/` (ohne eigene Domain). Stefan schaut drüber.
3. In GitHub Pages die eigene Domain `www.velo-center.de` eintragen.
   Danach in `tools/live_bauen.py` `BILD_BASIS = BASIS` setzen (WhatsApp-Vorschaubild), neu bauen und hochladen.
4. **IONOS → Domains → velo-center.de → DNS** (nur diese Einträge ändern):
   | Typ | Name | Wert |
   |---|---|---|
   | CNAME | www | `tiry38.github.io` |
   | A | @ | `185.199.108.153` |
   | A | @ | `185.199.109.153` |
   | A | @ | `185.199.110.153` |
   | A | @ | `185.199.111.153` |
   Die alten A-Einträge für `@` und `www` (heute `3.123.247.109`, Coco) löschen.
   **MX-Einträge (mx00/mx01.ionos.de) und TXT/SPF nicht anfassen – sonst gehen keine E-Mails mehr.**
5. Warten, bis die Umstellung durch ist (Minuten bis wenige Stunden). Dann in GitHub Pages „Enforce HTTPS“ einschalten.
6. Google Search Console: Domain bestätigen, `https://www.velo-center.de/sitemap.xml` einreichen.
7. Google-Unternehmensprofil: Website-Link prüfen.
8. Erst dann Coco kündigen.

## Admin-Bereich (sicher, über Google Firebase)
Adresse: `www.velo-center.de/admin` → Anmeldung mit **Benutzer + Passwort**. Geprüft wird auf dem Server von Google
(Firebase Authentication), die Rechte prüfen die Datenbank-Regeln `firebase/firestore.rules`. Ohne Anmeldung kann niemand
etwas ändern, auch nicht mit Programmierkenntnissen. Zu viele Fehlversuche sperrt Firebase automatisch.
Benutzer „kevin“ = intern `kevin@admin.velo-center.de` (keine echte Mail-Adresse nötig).

**Einrichten (einmalig, ca. 10 Minuten, Tiry mit eigenem Google-Konto – Claude hat keinen Zugang):**
1. https://console.firebase.google.com → „Projekt hinzufügen“ → Name `velo-center-web`, Google Analytics **aus**.
2. **Authentication** → Jetzt starten → Anbieter **E-Mail/Passwort** aktivieren (nur den ersten Schalter).
3. Authentication → **Nutzer → Nutzer hinzufügen**: E-Mail `kevin@admin.velo-center.de`, Passwort selbst wählen.
   (Stefan/Martina genauso, falls gewünscht.)
4. Authentication → **Einstellungen → Nutzeraktionen**: „Registrierung/Erstellen zulassen“ **aus** (niemand legt sich selbst ein Konto an).
5. **Firestore Database** → Datenbank erstellen → Standort **europe-west3 (Frankfurt)** → Produktionsmodus.
6. Firestore → **Regeln**: Inhalt von `firebase/firestore.rules` einfügen → Veröffentlichen.
7. Projekteinstellungen (Zahnrad) → „Meine Apps“ → **Web-App** hinzufügen (`</>`), Name `homepage`, kein Hosting.
   Den angezeigten `firebaseConfig`-Block (apiKey, authDomain, projectId, appId) **an Claude schicken** –
   das ist kein Geheimnis, er steht später ohnehin in der Seite. **Nie das Passwort schicken.**
8. Claude legt die Werte in `live/firebase.json` ab, baut neu und liefert aus. Danach `…/admin` öffnen und anmelden.

Kosten: Spark-Tarif (gratis). Besucher lesen pro Besuch 4 Dokumente (Grenze 50.000 Lesungen/Tag ≈ 12.000 Besuche/Tag).
Fotos aus dem Admin liegen komprimiert in der Datenbank (Firebase Storage bräuchte den Bezahl-Tarif).
Datenschutzerklärung: Absatz zu Google Firebase setzt das Bau-Skript automatisch ein (Markierungen `<!--FIREBASE-->` usw. im Prototyp nicht löschen).

## Bestand aktualisieren (nach dem Livegang)
`python3 tools/bestand_zu_json.py <Veloport-Export.csv>` → `python3 tools/live_bauen.py` → ins Web-Repo.

## Google-Bewertung automatisch (seit 13.11.2026)
- GitHub-Lauf **„Google-Bewertung“** im Web-Repo (`.github/workflows/google-bewertung.yml`, Skript `.github/google_bewertung.js`, beides kommt aus `tools/` über `live_bauen.py`) holt alle 3 Tage Sterne + Anzahl über die **Places API (New)** und schreibt `google.json` ins Web-Repo. Die Homepage liest die Datei; fehlt sie oder ist sie kaputt, bleiben die eingetragenen Werte (4,8 / 221).
- **Beim Einspielen der Live-Fassung `google.json` im Web-Repo nie löschen** (Aufräum-Befehl mit `! -name google.json`).
- **Einrichten (macht Tiry, Key nie an Claude):**
  1. https://console.cloud.google.com → Projekt anlegen (z. B. `velo-center-web`) → Abrechnung verknüpfen (Karte; ohne geht die Places API nicht).
  2. „APIs & Dienste“ → Bibliothek → **Places API (New)** aktivieren.
  3. „APIs & Dienste“ → Anmeldedaten → „Anmeldedaten erstellen“ → **API-Schlüssel** → Schlüssel einschränken: API-Einschränkung nur „Places API (New)“.
  4. Kostenbremse: „APIs & Dienste“ → Places API (New) → Kontingente → Anfragen pro Tag auf **10** setzen.
  5. GitHub → `Tiry38/velo-center-web` → Settings → Secrets and variables → Actions → New repository secret: Name `GOOGLE_PLACES_KEY`, Wert = Schlüssel.
  6. Actions → „Google-Bewertung“ → „Run workflow“ → grüner Haken = fertig.
- **Eingerichtet 13.11.2026:** Google-Cloud-Projekt `velo-center-web` (getrennt vom Projekt „Velocenter KI-Zentrale“), Places API (New) aktiv, Secret `GOOGLE_PLACES_KEY` in GitHub. Erster Abruf OK: 4,8 / 221, Place-ID steht in `google.json`.
- **Testzeitraum endet 13.02.2027** → vorher in der Google Cloud auf „Pay as you go“ umstellen (Upgrade), sonst schlägt der Abruf fehl (Seite zeigt dann die letzten Werte).
- Schlüssel am 13.11.2026 auf „Places API (New)“ eingeschränkt, Abruf danach weiter OK.
- **Kostenbremse geht erst nach dem Upgrade** (im Testzeitraum sind Kontingent-Änderungen gesperrt): direkt nach „Pay as you go“ unter https://console.cloud.google.com/apis/api/places.googleapis.com/quotas → ⋮ → „Kontingent bearbeiten“: **GetPlaceRequest per day = 10**, **SearchTextRequest per day = 5**.

- **Seit 22.11.2026:** Nach `plus_design()` legt `entwurf-modern/hintergrund12/live_hg12.py` den Herbstallee-Hintergrund, die Laub-Verwandlung und den Handy-Kopf auf alle Seiten (Bilder `img/hg12/`). Änderungen am Hintergrund nur in `entwurf-modern/hintergrund12/` machen.

## Wächter beim Live-Stellen (29.11.2026, Tiry: „alles, was löscht, prüft sich selbst“)
- `tools/live_wache.py` läuft in Bilder-Agent und Admin-Chat bei JEDEM Live-Stellen.
- **vorher** (vor dem Push): CNAME = www.velo-center.de, README/google.json da, alle 10 Seiten vollständig, jedes benutzte Bild vorhanden, keine geschützten Dateien gelöscht, keine Massenlöschung (> 10 % bzw. > 40 Dateien). Fehler → nichts wird veröffentlicht.
- **nachher** (nach dem Push): wartet bis GitHub Pages ausliefert, prüft alle 10 Seiten byte-gleich, Domain-Datei, http→https und github.io→Domain, 25 Bilder, echter Browser-Rundgang PC + Handy (Start, Service, Lager ≥ 5 Räder, keine Skriptfehler). Fehler → automatischer Rückfall (git revert genau dieses Stands, CNAME bleibt), Rückfall wird ebenfalls geprüft, Lauf wird rot (GitHub-Mail an Tiry).
- Von Hand prüfen: `python3 velocenter-homepage/tools/live_wache.py pruefen <klon von velo-center-web>`.
