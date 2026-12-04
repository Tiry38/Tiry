# Prompt: Velo-de-Ville-Schulungsvideo MY2027 (intern, Velocenter-Team)

> In eine neue Claude-Code-Sitzung im Repo **Tiry38/Tiry** einfügen (oder an die Sitzung „Velo-Film“ schicken).
> Stand der Fakten in diesem Prompt: 04.12.2026.

---

Du baust für das Velocenter Hessert (Wörth am Rhein) ein **internes Schulungsvideo** über den **VELO DE VILLE Konfigurator, Modelljahr 2027**. Zuschauer sind wir alle zusammen: Tiry, Stefan, Martina, René und Sascha. Ziel: Danach kann jeder von uns einen Kunden sicher durch den Konfigurator führen und weiß genau, **was sich von 2026 auf 2027 geändert hat**.

## 0. Vorher laden und lesen (Pflicht)
1. Skills laden: `werkzeug-scout`, `god-skill-reminder`, `zukunfts-design`, `vdv-konfigurator-film`, `tiry-projekte`, `humanizer` (für den Sprechertext).
2. Memory lesen, besonders: `homepage-video-v1-kritik`, `keine-gesichter-auch-nicht-unscharf`, `unklar-nachfragen-nicht-raten`, `homepage-aufnahme-technik`.
3. Branch **`claude/practical-wozniak-y13yur`** holen (Arbeit der Sitzung „Velo-Film“). Lesen: `CLAUDE.md` (Abschnitt „Sprecher“), `.claude/skills/vdv-konfigurator-film/SKILL.md`, `vdv-film/` (Engine, `DREHBUCH.md`, `FAKTEN.md`, `tools/`), `velo-film/src/` (`tts-gemini.js`, `tts-google.js`, `abgleich.js`, `aussprache.js`).
4. **Gleicher Stil und gleiche Technik wie die Velo-Film-Konfiguratorfilme**: dunkler Showroom (#121214), Grain, ein Akzent VDV-Orange #FF6F00, Sora/Outfit, deterministische Engine `seek(t)`, Konva-Renderings aus dem echten Konfigurator (`Konva.stages[0].toDataURL({pixelRatio:4})`), Rad aus Lichtkontur, eigener Cursor mit Klick-Ripple, Kamera fährt aufs Bauteil, Feder-Physik. Nicht neu erfinden – die vorhandene Engine erweitern.

## 1. Umfang: nur unsere Modelle
Nur diese drei Reihen, alles andere weglassen:
- **AEB** (alle Varianten, die es MY2027 gibt, z. B. AEB PRO und – falls vorhanden – AEB Pure)
- **HUBᵉ** (neu zum MY2027, „Urban Light“, ab ca. 19 kg laut Fachpresse → live prüfen)
- **SEB** (alle Varianten MY2027, z. B. SEB PRO, SEB Pure, SEB PRO Cargo – live prüfen, welche es gibt)

Welche Varianten es genau gibt, **live auf velo-de-ville.com und im Konfigurator** feststellen. Passt eine Bezeichnung nicht eindeutig (z. B. ob „SEB PRO Cargo“ dazugehört), **eine kurze Ja/Nein-Frage an Tiry** stellen, nicht raten.

## 2. Fakten sammeln (vor jedem Bild, vor jedem Satz)
1. **MY2027 live auslesen** (Playwright, Ablauf wie im Skill `vdv-konfigurator-film`): pro Modell und Motorstufe alle Reiter, alle Optionsgruppen, alle Optionen mit Aufpreis, Startpreis, Gewicht, Lieferampel. **Jede Abhängigkeit einzeln testen** (welche Wahl blendet was ein/aus, welches Paket sperrt was). Ergebnis in `schulung-vdv-2027/FAKTEN-2027.md`.
2. **MY2026 zum Vergleich**: Konfigurator-Links mit `026-…`, VDV-News/Pressetexte MY27 („rund 2 kg leichter“, „Akkus bis 800 Wh“ usw.), Web-Archiv (Wayback) der MY26-Produktseiten, Händler-/Katalogdaten. Ergebnis in `FAKTEN-2026.md`.
3. **Vergleichstabelle** `VERGLEICH-26-27.md`: pro Reihe und pro Reiter: neu / weggefallen / geändert (Preis, Gewicht, Motoren, Akkus, Displays, Schaltungen, Rahmenformen, Farben, Pakete, Sicherheit, Zubehör, Bedienung des Konfigurators selbst).
   Jede Zeile mit Quelle. **Was sich nicht belegen lässt, steht als „unsicher“ drin und wird im Video nicht als Tatsache gesagt.**
4. Bekannte Punkte aus `FAKTEN.md` (AEB PRO, 24.11.2026) übernehmen, aber neu gegenprüfen – Preise können sich geändert haben.

## 3. Aufbau des Videos (gerne 20 Minuten und mehr)
**Tempo ruhig. Nichts verschwindet, bevor man es lesen konnte.** Jede Einstellung mit kurzem Überbegriff + einer informativen Infozeile, die lange genug steht (Regel aus der Homepage-Video-Kritik). Lieber länger als zu schnell.

**Kapitel 0 – Einstieg + Inhaltsübersicht (ca. 1 Min.)**
Velocenter-Logo oben, freigestellt, scharf. Der Sprecher sagt am Anfang klar, **was in dem Video erklärt wird** – die Schwerpunkte als kurze Übersicht, die gleichzeitig als Kapitel-Liste im Bild steht und dabei Punkt für Punkt aufleuchtet:
1. So ist der Konfigurator aufgebaut
2. Was ist neu 2027 – im Vergleich zu 2026
3. AEB im Detail
4. HUBᵉ im Detail (neue Reihe)
5. SEB im Detail
6. Abhängigkeiten und Sperren – die Stolperfallen
7. Lieferzeiten, Preise, Gewicht richtig lesen
8. Die drei Reihen im direkten Vergleich: welches Rad für welchen Kunden
9. Zusammenfassung zum Merken
(Übersicht an die tatsächlich belegten Inhalte anpassen.) Kurze Ansprache ans Team ohne Namen-Aufzählung im Bild, z. B. „Für unser Team im Velocenter“.

**Kapitel 1 – Bedienung des Konfigurators (3–4 Min.)**
Sichtbar klicken und scrollen: Modell wählen, Motorstufe, Reiter-Leiste (BASIS, STYLE, AUSSTATTUNGSPAKETE, ERGONOMIE, KOMFORT, SICHERHEIT, ZUBEHÖR – live prüfen), Preis- und Gewichtsanzeige, Lieferampel (grün/gelb), Zusammenfassung, Speichern/PDF/Händler. Was sich an der Bedienung gegenüber 2026 geändert hat.

**Kapitel 2 – Neu 2027 auf einen Blick (2–3 Min.)**
Großer Vorher/Nachher-Moment: Links 2026, rechts 2027, Unterschiede leuchten auf. Nur belegte Punkte.

**Kapitel 3–5 – AEB, HUBᵉ, SEB (je 4–5 Min.)**
Pro Reihe: Wofür ist das Rad gedacht · Rahmenformen und Größen · Motorstufen mit Nm · Akkus · Displays · Schaltungen/Antrieb · Farben · Pakete · Sicherheit/Zubehör · Startpreis und Gewicht · **was ist anders als 2026** (beim HUBᵉ: neu, deshalb Abgrenzung zu AEB/SEB statt Vorjahr). Jede Option sichtbar im Konfigurator angeklickt, Rad wechselt per Lichtkante.

**Kapitel 6 – Stolperfallen (2–3 Min.)**
Alle live gefundenen Sperren, z. B. (AEB PRO, Stand 24.11.2026 – neu prüfen): Range Extender blendet Frontzubehör aus · Gates-Riemen sperrt bestimmte Bremse · Kiox 500 tauscht Smartphone Grip gegen Zusatzoption Purion · Enviolo blendet Reiter „Antrieb“ ein · jedes Paket sperrt andere Teile · Speedlifter sperrt Luftgabel. Als klare Warnkarten: „Wenn du X wählst, fällt Y weg.“

**Kapitel 7 – Lieferzeit, Preis, Gewicht (1–2 Min.)**
Ampel erklären, Gewichtsangabe ± 10 %, Preis zählt live mit.

**Kapitel 8 – Direktvergleich (2 Min.)**
Die drei Reihen nebeneinander (kein Kachelraster – als räumliche Achse/Zeitstrahl o. ä.): Einsatz, Gewicht ab, Preis ab, Motoren, Akkus, typischer Kunde.

**Kapitel 9 – Zum Merken (1 Min.)**
Die 5–7 wichtigsten Punkte, langsam, zum Mitschreiben.

Kapitelmarken als Datei (`kapitel.txt` im YouTube-Format) und eingeblendete Kapitelnummer im Bild, damit man im Laden gezielt springen kann.

## 4. Sprecher
- **Beste Stimme (Gemini 3.8 Flash TTS, G4 `de-de-csagent-3`) ist heute aufgebraucht** (10 Gratis-Anfragen). Deshalb die zweitbeste Stimme:
  1. **Zuerst:** dieselbe Stimme G4 `de-de-csagent-3` über **`gemini-3.8-flash-lite-tts`** – laut `velo-film/src/tts-gemini.js` mit eigenem Tageskontingent (vorher prüfen, ob das Kontingent wirklich getrennt ist; unsicher).
  2. **Wenn das nicht geht:** Google **Chirp 3 HD „Charon“**, Tempo **0.9** (`de-DE-Chirp3-HD-Charon`, `vdv-film/tools/tts.py` bzw. `velo-film/src/tts-google.js`; Proxy injiziert den Schlüssel).
- Stil: warm, ruhig, nahbar, wie ein erfahrener Kollege, der dem Team etwas erklärt – keine Werbestimme, deutliche Pausen zwischen Kapiteln.
- Text pro **Kapitel in einer Anfrage** (bei Gemini max. 10 Anfragen/Tag einplanen, Probe eingerechnet), dann per `abgleich.js` auf die Szenen teilen – nie Satz für Satz.
- Aussprache über `velo-film/src/aussprache.js` (u. a. „Velo de Vill“, „Velo-Sennter“, Bosch-Begriffe). Fehlende Begriffe (HUBᵉ = „Hub E“ – vorher klären, wie VDV es ausspricht) ergänzen.
- Sprechertext mit `humanizer` glätten: kurze Sätze, keine Floskeln, keine Werbesprache.
- **Vor dem Rendern eine Sprecherprobe (ca. 30 s) an Tiry schicken** und auf OK warten.

## 5. Ton und Bild
- Musik ruhig, modern-elektronisch, unter dem Sprecher deutlich leiser (Ducking); Ticks/Klicks aus `tools/audio.py`.
- Keine Personen, keine Gesichter (auch nicht unscharf). Nur Räder, Bauteile, Konfigurator.
- Nur farbige Räder als Hauptbild, wo der Konfigurator das hergibt.
- Kein KI-Einheitslook (zukunfts-design-Verbotsliste), Kontrast ≥ 4.5:1, Text groß genug für den Laden-Fernseher.
- Kennzeichnung im Bild: „Interne Schulung Velocenter · keine offizielle Werbung von VELO DE VILLE“.

## 6. Ausgabe
- Hauptfassung 16:9, 3840×2160, 60 fps, mit Sprecher + Untertitel-Datei (SRT).
- Laden-Fassung 1920×1080 (läuft auf den schwachen Laden-PCs flüssig).
- Kapitel einzeln als kurze Dateien (zum gezielten Nachschauen).
- Produktbilder von VDV **nicht** in öffentliche Repos committen; Videos nur intern ablegen (Release-Asset privat oder Tiry direkt schicken). Code und Faktendateien in `schulung-vdv-2027/` auf deinem Arbeits-Branch committen und pushen.

## 7. Abnahme (alles selbst prüfen, dann erst „fertig“)
- [ ] Am Anfang wird gesagt und gezeigt, was im Video erklärt wird (Kapitel-Übersicht).
- [ ] Länge mindestens 20 Minuten, nichts zu schnell, jede Infozeile in Ruhe lesbar.
- [ ] Nur AEB, HUBᵉ, SEB.
- [ ] Jede Zahl im Video steht mit Quelle in `FAKTEN-2027.md` / `VERGLEICH-26-27.md`; Unsicheres wird nicht als Tatsache gesagt.
- [ ] Alle live gefundenen Sperren/Abhängigkeiten kommen vor.
- [ ] Sprecher ist die zweitbeste Stimme nach Punkt 4, Probe von Tiry abgenommen, Aussprache sauber.
- [ ] Standbilder aus jedem Kapitel (Desktop + Handy-Ansicht) angesehen, gegen die Verbotsliste geprüft.
- [ ] Videos ruckelfrei durchgesehen (Bild-Differenzen geprüft, keine stehenden Hintergründe).
- [ ] Tiry bekommt: Videos, Kapitelliste, Vergleichstabelle 2026/2027 als kurze Übersicht.
