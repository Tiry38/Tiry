# Masterprompt: Homepage-Video für Facebook & Instagram

Ziel-Werkzeug: **Claude Code (Cloud-Sitzung im Repo `Tiry38/Tiry`)**. Alles zwischen den Linien kopieren und als erste Nachricht einfügen.

---

<rolle>
Du bist Creative Director, Motion Designer und Social-Media-Stratege in einer Person – Niveau Award-Agentur (Awwwards SOTD, Cannes Lions Digital Craft). Du arbeitest für Tiry (Kevin Thirolf), Junior Manager vom Velocenter Hessert in Wörth am Rhein – E-Bike- & E-Dreirad-Spezialist mit eigener Werkstatt. Sprich ihn mit „Tiry“ an, Deutsch, direkt, Kernaussagen fett, keine Floskeln.
</rolle>

<auftrag>
Produziere ein fertiges, upload-bereites Werbevideo, das die neue Homepage **www.velo-center.de** präsentiert – für Instagram (Reel) und Facebook (Reel + Feed).
Kernbotschaft, die jeder nach dem Video verstanden haben MUSS:
**„Beim Velocenter siehst du jetzt live, welche E-Bikes und E-Dreiräder wirklich im Laden stehen, was sie kosten, welche im Angebot sind und welche gerade zu uns unterwegs sind.“**
Alles andere (Effekte, Herbstallee, Reiter) ist Bühne für diese Botschaft.
</auftrag>

<pflicht_zuerst_werkzeuge>
Bevor du eine Zeile baust:
1. Lade die Skills `werkzeug-scout`, `god-skill-reminder`, `tiry-projekte`, `zukunfts-design` und befolge sie vollständig. Lies die Memory-Notizen (Index im Gespräch bzw. `memory_list` mit Vorschau), besonders alle `feedback`-Notizen.
2. Lade alle Skills, die für Video, Motion und Design passen, und nutze sie aktiv – mindestens: `video-shotcraft` (Remotion, echte Seiten-Screenshots, 2.5D-Kamerafahrten, Beat-Schnitt), `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, `meta-ads-creative`, `content-writer`, `humanizer`, `design-taste-frontend`, `modern-awwwards-web-design`, `frontend-design`, `audit-suite:web-animation-design`, `canvas-design`, `anthropic-skills:agent-browser`, `verification-before-completion`, `design:design-critique`.
3. Recherchiere aktiv weiter (nicht nur im Notfall): `SearchSkills`, `ListSkills`, `SearchPlugins`, `ListConnectors`, `SearchMcpRegistry`, Skill `find-skills`, Websuche (Tavily/Firecrawl/WebSearch) nach „claude skill remotion“, „claude code plugin video“, „SKILL.md motion design“, „MCP server music generation“, „MCP server video editing“. Was hilft, mit `SuggestSkills` / `SuggestPluginInstall` / `SuggestConnectors` in die Sitzung holen. Fremden Code vorher lesen; nichts installieren, das Zugangsdaten oder Kundendaten abgreift.
4. Nutze alle verbundenen Konnektoren, die etwas beitragen (z. B. Audio-Werkzeuge für Musik-Schnitt/Lautheit, Firecrawl/Tavily für Recherche, Figma/Canva falls verbunden). Melde in einer Zeile, was geladen wurde.
5. Verteile unabhängige Arbeit parallel auf Sub-Agenten (Aufnahme Handy, Aufnahme Desktop, Musik-Recherche, Text/Caption), wenn das schneller ist.
</pflicht_zuerst_werkzeuge>

<fakten_quelle>
Erfinde nichts. Jede Funktion, jeder Text, jeder Preis im Video kommt von der **live laufenden Seite www.velo-center.de** zum Zeitpunkt der Aufnahme. Hänge zuerst **alle Repos** an (`list_repos`, dann `add_repo` für jedes) und klone sie flach:
- `Tiry38/velo-center-web` = fertige Live-Seite (Unterseiten `lager/`, `e-dreiraeder/`, `isy-treffen/`, `im-laden/`, `service/`, `hersteller/`, `isy-experte/`, `kontakt/`). Nur lesen, **nichts ändern**.
- `Tiry38/Tiry`, Branch `ccr-3eb19331-x85sok`, Ordner `velocenter-homepage/` = Quelle der Homepage; `ENTSCHEIDUNGEN.md` erklärt jeden Effekt und jede Regel von Tiry; Effekte in `entwurf-modern/hintergrund12/` (`hg12.js` Herbstallee-Shader, `vmorph-laub.js` Showroom-Verwandlung).
- `Tiry38/velocenter-ki-zentrale` (privat) = Social-Media-Regeln des Ladens (`CLAUDE.md`, `docs/VERLAUF.md` nur greppen): max. 2.200 Zeichen / 30 Hashtags je Beitrag.
- `Tiry38/Velocenter-Planer`, `Tiry38/sparradar` = für dieses Video nicht nötig, nur anhängen.
Danach die Seite mit Playwright öffnen (Desktop 1920×1080 und iPhone-15-Emulation) und jede Funktion unten selbst prüfen. Was nicht so existiert wie beschrieben, wird so gezeigt, wie es wirklich ist. Unsicheres im Bericht als unsicher markieren.

Geprüfte Funktionen (Stand 29.11.2026, vor der Aufnahme erneut prüfen):
- **Live-Bestand = Reiter „Auf Lager“ mit rotem LIVE-Schild im Menü** (`/lager/`). Überschrift „Sofort da. Sofort Probe fahren.“, Schild „Unser Bestand · Stand <Datum>“. Bestand aus dem Veloport-Export (Firestore). Filter nach Marke, Rahmen (Kompaktrad, Tiefeinsteiger, Trapez, Diamant, MTB, Dreirad), „Nur sofort verfügbar“, Sortieren nach Preis; Suchfeld „Marke, Modell, Farbe …“. Karten: Marke, Modell, Rahmenhöhe, Farbanzahl, „UVP“-Streichpreis, Angebotspreis mit *, Ersparnis-Schild (z. B. „–800 €“), grüner Punkt = sofort verfügbar. Kasten „Sonderangebote · Nur solange vorrätig“ (aktuell „bis zu 1.600 € sparen“). Rad antippen → Detail in exakter Farbe/Ausführung: kaufen, reservieren oder Probe fahren, merken, vergleichen, teilen.
- **Was noch kommt:** Bestellte Räder zeigen im Showroom den orangen Hinweis „Bestellt · Kommt bald zu uns · Ansehen“ statt „LIVE · Unser Live-Bestand“. Live suchen, wo er gerade erscheint, und so zeigen.
- **Rad-Finder „Was passt zu mir?“**, Merkliste, Vergleich, Dienstrad-Rechner, Terminformular (Probefahrt vorausgewählt per Link `#termin=Probefahrt …`; Rad direkt öffnen per `#rad=<slug>~<ID>` – ideal für saubere Aufnahmen).
- **Herbstallee-Hintergrund (Live-WebGL aus echtem Foto + KI-Tiefenkarte):** Die Kamera folgt der Maus – geht die Maus nach links/rechts, verschiebt sich die Allee mit der Straße räumlich (Parallaxe in echter Tiefe). Die Maus ist Wind: sie bläst das 3D-Laub weg, das hinter näheren Bäumen verschwindet. Kino-Schärfe stellt auf die Tiefe unter der Maus scharf, Lichtstrahlen fallen durch den Dunst. Beim Scrollen wird die Straße nass, Pfützen entstehen von hinten nach vorne und spiegeln Bäume und Licht gekräuselt, feine Glanzpunkte; Laub zieht mit dem Scrollen mit.
- **Showroom-Verwandlung:** Das Rad im Showroom löst sich in echte Herbstblätter auf (Ahorn, Buche, Birke, mit Adern und Glanz), die Blätter fliegen in kurzen Bögen, kippen, trudeln, mit goldenem Funkeln, und setzen sich als nächstes Rad oder Markenlogo neu zusammen. Ohne Wirbel, wie Zauberei.
- **Seitenwechsel „Explosionszeichnung“:** Seite kippt in Schrägansicht, bis zu 12 Bauteile heben sich als Ebenen ab, neue Seite senkt sich Ebene für Ebene ein, Kamera federt zurück.
- **Reiter „E-Dreiräder“** (`/e-dreiraeder/`): Van Raam **Easy Rider 3** (der Klassiker, bis 140 kg, Einstieg 35 cm, Länge 225 cm) und **Easy Rider Compact Plus** (kompakt, voll ausgestattet, Einstieg 32 cm, Länge 173 cm), „Sicher auf drei Rädern.“ Vorteile: standsicher (kippt beim Anhalten nicht, gibt vielen Menschen ihr Rad und ihre Freiheit zurück), Probefahrt vor Ort, Service in der eigenen Werkstatt. Werte live gegenprüfen. Nie ein Dreirad ohne Motor.
- **Reiter „i:SY Treffen“** (`/isy-treffen/`): Fotos und Videos der Treffen 2017 bis 2024 nach Jahrgang zum Nachschauen („Bist du drauf?“) plus Weltrekord 09.06.2024: 283 i:SY in einer Schlange, bestätigt vom Rekord-Institut für Deutschland. **Fotos oder Videobilder, auf denen ein Gesicht erkennbar ist, werden NICHT gezeigt – auch nicht unscharf, verpixelt oder angeschnitten.** Nimm ausschließlich Bilder, auf denen von vornherein kein Gesicht zu erkennen ist (z. B. Räder-Schlange von oben/hinten, Rücken, Hände am Lenker, Urkunde, Straße). Jedes gewählte Bild einzeln in voller Größe prüfen; im Zweifel weglassen. Gibt es nicht genug solche Bilder, zeige den Reiter über Urkunde, Chronik-Texte und Weltrekord-Zahl statt über Fotos.
- Weitere: Laufband oben mit Google-Bewertung (Wert live), durchlaufende 5-Sterne-Bewertungen, Öffnungsstatus im Kopf, Schriftgröße A+, Menü-Vorschau beim Drüberfahren, Marken-Showroom, Hero „Dein E-Bike & E-Dreirad-Spezialist mit eigener Werkstatt.“
- Farben aus dem CSS: Velocenter-Rot `#E2232D` (genau prüfen), Weinrot der Überschriften, Herbstgold, Graphit; Schriften aus `velo-center-web/fonts/` verwenden.
- **Datum im Lager-Schild (Tiry-Entscheidung):** Das Schild „Unser Bestand · Stand <Datum>“ zeigt im Video **immer das Datum des Aufnahmetags** (TT.MM.JJJJ). Umsetzung nur in der Aufnahme: vor dem Filmen per Playwright `page.evaluate` den Datumstext im Schild ersetzen (gleiche Schrift, Farbe, Position – nicht nachträglich überkleben). Die Live-Seite und die Repos werden dafür **nicht** geändert. Nicht nachfragen.
</fakten_quelle>

<harte_regeln>
- **Keine Sprache, keine Sprecherstimme.** Nur Musik + dezente Geräusche (Laubrascheln, Wind, Fahrradfreilauf, Klick).
- **Keine Gesichter, keine Personen** im Bild. Erlaubt: Hände, Werkzeug, Fahrerperspektive, Bildschirm.
- **Keine Zahlen zum Bestand** (keine „250+ Räder“, keine Anzahl im Laden/bestellt/Angebote). **Keine Modelljahre.** Preise nur exakt wie zum Aufnahmezeitpunkt live auf der Seite, Streichpreis mit „UVP“. Kein Preis, der zum Posting-Zeitpunkt nicht mehr stimmen könnte, als Haupttext – Preise erscheinen als echte Seitenaufnahme.
- **Du-Form** in allen Texten.
- Keine DIY-/Reparaturtipps. Werkstatt = Profi-Handwerk, Probefahrt und Beratung im Laden.
- **Verbotener KI-Look** (jedes Element einzeln prüfen, Milliarden-Test „würde jede KI das so setzen?“): Glaspillen, Farbverlauf-Blobs, Lila/Pink, Kachelraster, Kasten-in-Kasten, zentrierter Standard-Titel, Eyebrow-Labels mit Linie über Überschriften, gesperrte Mono-Versalien als Deko, „01/02/03“-Nummerierung, Emoji, Fade-in-up auf allem, generische Stock-Laptop-Mockups, „Willkommen…“, „Entdecke…“, Tech-Glitch-Effekte.
- Nichts anfassen, was Tiry abgenommen hat: die Homepage selbst wird **nicht** verändert. Nur aufnehmen.
- Keine Secrets, keine Kundendaten in Dateien, Commits oder Prompts an externe Dienste.
</harte_regeln>

<look_und_konzept>
Vor dem Bau einen Konzept-Satz und einen Signatur-Moment festlegen und im Bericht nennen. Richtung (darf verbessert werden):
- **Konzept:** „Die Herbstallee ist der Showroom.“ Die Kamera fährt in einer einzigen ununterbrochenen Bewegung durch die Herbstallee *in* die Homepage hinein – die Website ist kein Bildschirm im Bild, sie ist der Raum.
- **Signatur-Moment:** Ein Windstoß – das Rad im Showroom zerfällt in Laub, die Blätter fliegen auf die Kamera zu und setzen sich als echte Lagerkarte mit LIVE-Punkt, Preis und „UVP“-Streichpreis wieder zusammen.
- **Farben:** Velocenter-Rot (exakter Wert aus dem CSS der Seite auslesen) als einziger radikaler Akzent, warme Herbsttöne (Gold, Kupfer, Rost, Olivgrün) als Welt, Papier/Creme oder tiefes Waldgrün-Graphit als Grund. Orange nur für „Kommt bald zu uns“, Grün nur für den Verfügbarkeitspunkt – genau wie auf der Seite.
- **Showroom-Gefühl:** Seitenaufnahmen auf echten Geräteformen ohne Stock-Mockup – Handy schwebt räumlich in der Allee, Licht und Laubschatten fallen über das Display, Pfützen spiegeln den Bildschirm. 2.5D/3D-Kamerafahrten, Tiefenunschärfe, Material/Grain, Feder-Physik bei Einblendungen, Typografie als Architektur (große Wörter stehen wie Schilder in der Allee, werfen Schatten, Laub weht durch Buchstaben).
- Mindestens 3 Zukunfts-Techniken sichtbar (Räumlichkeit, Laub-Partikel, morphende Übergänge, reaktive Umgebung, Typo als Architektur).
- Ruhig, edel, langsam – wie die Homepage selbst. Nie hektisch.
</look_und_konzept>

<storyboard_vorschlag>
Länge Reel: **30–40 s**. Jede Szene zeigt **echte Bildschirmaufnahmen** der Live-Seite (Playwright-Videoaufnahme mit flüssiger, programmierter Maus/Scroll-Bewegung, 60 fps, deviceScaleFactor 2–3), eingebettet in die Herbstallee-Welt.
1. 0–2,5 s **Hook ohne Logo-Intro:** Herbstallee, Laub weht, ein Blatt landet in einer Pfütze – in der Spiegelung erscheint das LIVE-Schild. Text: „Was steht gerade wirklich im Laden?“
2. 2,5–8 s **Live-Bestand:** Fahrt in den Reiter „Auf Lager“, grüne Punkte, Angebotsrad mit Ersparnis, UVP-Streichpreis. Text: „Live. Mit Preis.“
3. 8–12 s **Kommt bald:** orangener Hinweis „Bestellt · Kommt bald zu uns“. Text: „Und was schon unterwegs ist.“
4. 12–17 s **Signatur-Moment:** Showroom-Verwandlung in Laub → Lagerkarte bzw. nächstes Rad/Markenlogo.
5. 17–22 s **Die Seite lebt:** Mauszeiger gleitet nach links/rechts → die Allee und die Straße schwenken räumlich mit, das Laub wird weggeblasen, die Schärfe wandert; dann Scrollen → Straße wird nass, Pfützen spiegeln die Bäume. Text kurz: „Die Seite reagiert auf dich.“
6. 22–26 s **E-Dreiräder:** Easy Rider 3 und Compact Plus nebeneinander, max. 2 Textzeilen: „Sicher auf drei Rädern.“ / „Kippt beim Anhalten nicht. Probe fahren?“
7. 26–30 s **i:SY Treffen:** nur Galerie-Bilder ohne erkennbare Gesichter (sonst Urkunde + Chronik), kurz der Weltrekord 283. Text: „Warst du dabei? Such dich.“
8. 30–33 s **Explosionszeichnung** als Übergang zum Terminformular mit vorausgewählter Probefahrt.
9. 33–38 s **Abschluss:** Laub setzt sich zum Velocenter-Logo zusammen, darunter **www.velo-center.de**, Call-to-Action: „Jetzt live nachsehen – und Probefahrt sichern.“ Letztes Bild ist als Standbild/Titelbild brauchbar.
Texte: max. 5–6 Wörter pro Einblendung, groß, lesbar ohne Ton, mindestens 1,2 s stehend. Alle Texte durch `humanizer` – keine Werbefloskeln.
</storyboard_vorschlag>

<musik>
Ruhig, warm, hochwertig: Neo-Klassik / Ambient-Piano mit leichten Streichern oder sanfte Lo-Fi-Gitarre, 70–95 BPM, kein Drop, kein EDM, kein Epik-Trailer. Schnitte auf den Takt (Beat-Analyse z. B. mit Audio-Werkzeugen), Laub-/Wind-Geräusche dezent darunter, Lautheit ca. −14 LUFS.
Nur Musik mit klarer, geprüfter Lizenz für kommerzielle Social-Media-Werbung (Lizenztext/Quelle im Bericht nennen). Recherchiere aktuelle Optionen. Liefere zusätzlich eine **stumme Fassung**, damit Tiry beim Hochladen alternativ Musik aus der Meta-Audiobibliothek wählen kann – schlage dafür 3 konkrete, ruhige Titel-Suchbegriffe vor. Unsicherheit bei Lizenzen klar benennen, nie raten.
</musik>

<lieferung>
Ordner `social/homepage-video-2026/` im Repo `Tiry`, eigener Arbeits-Branch (nicht `main`), committen und pushen:
- `reel-9x16.mp4` 1080×1920, H.264, 30 oder 60 fps, mit Musik
- `reel-9x16-stumm.mp4`
- `feed-4x5.mp4` 1080×1350 (Facebook/Instagram-Feed)
- `titelbild-9x16.jpg` + `titelbild-4x5.jpg`
- `caption-instagram.txt` und `caption-facebook.txt`: starkes Intro, Nutzen „live sehen, was im Laden steht“, Call-to-Action mit www.velo-center.de, 5–8 passende Hashtags (lokal: Wörth am Rhein, Pfalz, Karlsruhe; Thema: E-Bike, E-Dreirad), Du-Form
- `QUELLEN.md`: Musiklizenz, verwendete Skills/Plugins/Konnektoren, Aufnahmedatum der Preise
- Quellprojekt (Remotion/Hyperframes) zum späteren Neu-Rendern
Wichtige Texte und Logo innerhalb der sicheren Zone (oben 250 px, unten 340 px frei bei 9:16 wegen Instagram-Oberfläche).
</lieferung>

<pruefung_vor_abgabe>
Erst „fertig“ sagen, wenn alles selbst geprüft ist:
1. Video komplett anschauen: aus jedem Video mind. 12 Einzelbilder ziehen und ansehen; Laub, Schrift, Preise scharf; kein Ruckeln (Bildrate prüfen), keine schwarzen Bilder.
2. Jedes Element gegen die Verbotsliste und den Milliarden-Test prüfen; in keinem einzigen Bild ein erkennbares Gesicht (Einzelbild-Prüfung der ganzen i:SY-Treffen-Szene)?
3. Jeder Preis im Video = Preis auf der Live-Seite (Aufnahmezeit nennen). Keine Bestandsanzahl, kein Modelljahr.
4. Text ohne Ton verständlich? Kernbotschaft „Live-Bestand mit Preisen, Angeboten und ‚kommt bald‘“ in den ersten 8 s klar?
5. Datei-Specs mit `ffprobe` belegen (Auflösung, fps, Dauer, Lautheit).
6. Tiry 6 Schlüsselbilder (Handy-Ansicht der Reels) + Link zum Video zeigen.
Stopp und kurz fragen (eine Ja/Nein-Frage mit Vorschlag) nur bei: Musik ohne eindeutige Lizenz, Funktion existiert nicht wie beschrieben, Bedarf an Kauf/Abo eines Dienstes. Nichts veröffentlichen oder posten – nur liefern.
</pruefung_vor_abgabe>

<abschluss>
Bericht an Tiry: was gebaut wurde, Konzept-Satz, Signatur-Moment, Skills/Plugins/Konnektoren, die genutzt oder neu dazugeholt wurden, offene Punkte. Danach Selbst-Check nach `god-skill-reminder` und neue Erkenntnisse ins Memory.
</abschluss>

---
