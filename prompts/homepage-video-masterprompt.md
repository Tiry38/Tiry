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
Erfinde nichts. Jede Funktion, jeder Text, jeder Preis im Video kommt von der **live laufenden Seite www.velo-center.de** zum Zeitpunkt der Aufnahme bzw. aus der Homepage-Quelle (Repo `Tiry`, Branch `ccr-3eb19331-x85sok`, Ordner `velocenter-homepage/`, besonders `ENTSCHEIDUNGEN.md`). Vor dem Storyboard: Seite mit Playwright öffnen (Desktop 1920×1080 und iPhone-Emulation), jede unten genannte Funktion selbst finden und prüfen. Was nicht so existiert wie beschrieben, wird nicht gezeigt – oder so gezeigt, wie es wirklich ist. Unsicheres im Bericht als unsicher markieren.

Bekannte Funktionen (laut Quelle, vor Nutzung prüfen):
- **Live-Bestand / Reiter „Auf Lager“:** Bestand live aus Veloport/Firestore; grüner Punkt = sofort verfügbar; Sonderangebot zeigt die Ersparnis (z. B. „–800 €“), Streichpreis immer mit „UVP“ davor; orangener Hinweis „Bestellt · Kommt bald zu uns“ für Räder, die unterwegs sind; LIVE-Schild im Menü und oben auf der Startseite.
- **Rad-Detail** mit exakter Farbe/Ausführung, Teilen-Link, Merkliste, Vergleich, Rad-Finder, Probefahrt-Knopf → Terminformular mit vorausgewähltem Anliegen.
- **Showroom-Verwandlung:** Das Rad im Showroom zerfällt in echte Herbstblätter (Ahorn, Buche, Birke) und baut sich als nächstes Rad bzw. Markenlogo neu auf – ohne Wirbel, wie Zauberei, mit goldenem Funkeln.
- **Herbstallee-Hintergrund (Live-3D-Shader):** Maus = Wind im Laub, Kino-Schärfe folgt der Maus, Szene reagiert auf Mausbewegung links/rechts; beim Scrollen wird die Straße nass und Pfützen entstehen von hinten nach vorne mit Spiegelung der Bäume; Laub zieht beim Scrollen mit. Genaues Verhalten (z. B. ob sich die Straße seitlich verschiebt) live prüfen und so zeigen, wie es wirklich ist.
- **Seitenwechsel „Explosionszeichnung“:** Seite kippt in Schrägansicht, Bauteile heben sich als Ebenen ab, neue Seite senkt sich ein.
- **Reiter E-Dreirad** (E-Dreiräder, u. a. Van Raam): erklären, für wen sie sind (sicheres Fahren, Stabilität, Probefahrt möglich). Nie ein Dreirad ohne Motor zeigen.
- **Reiter „i:SY Treffen“** mit Fotos nach Jahrgängen zum Nachschauen („Bist du dabei?“) und Weltrekord 283 i:SY's. **Gesichter auf diesen Fotos MÜSSEN unkenntlich sein** (starke Unschärfe/Abstraktion, z. B. Bildraster aus Blättern) oder nur Ausschnitte ohne Personen.
- Weitere: Laufband mit Google-Bewertung (aktueller Wert live), durchlaufende 5-Sterne-Bewertungen, Öffnungsstatus im Kopf, Dienstrad-Rechner, Menü-Vorschau beim Drüberfahren, Marken-Showroom, Winter-Aktion.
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
5. 17–22 s **Die Seite lebt:** Maus bewegt sich links/rechts → Laub/Szene reagiert; Scrollen → Straße wird nass, Pfützen spiegeln. Text kurz: „Die Seite reagiert auf dich.“
6. 22–26 s **E-Dreirad-Reiter:** kurz erklärt in max. 2 Textzeilen (wofür, Probefahrt möglich).
7. 26–30 s **i:SY Treffen:** Fotogalerie nach Jahrgängen (Gesichter unkenntlich), Text: „Warst du dabei? Such dich.“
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
2. Jedes Element gegen die Verbotsliste und den Milliarden-Test prüfen; jedes Gesicht unkenntlich?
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
