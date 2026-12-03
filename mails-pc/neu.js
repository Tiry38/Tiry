// „Was ist neu“ – wie bei SparRadar: nach jeder Aktualisierung einmal kurz zeigen, was sich geändert hat.
// Pflege: Bei jeder Änderung, die Tiry merkt, oben einen Eintrag mit der nächsthöheren Nummer ergänzen (einfaches Deutsch).
export const NEU = [
    { nr: 25, datum: '03.12.2026', texte: [
            'Ordner öffnen und Zurückholen im Verlauf warten nicht mehr hinter dem Aufräumen im Hintergrund – deine Klicks haben jetzt Vorrang (vorher teils über eine Minute).',
            'Handy fragt Google wieder höchstens 8 Mails gleichzeitig ab – mehr hat zusammen mit dem PC Googles Bremse ausgelöst.',
        ] },
    { nr: 24, datum: '02.12.2026', texte: [
            'Handy: Ordner öffnen sich viel schneller – erst die neuesten 20 Mails, der Rest beim Scrollen. Ein Ordner, den du schon offen hattest, erscheint sofort.',
            'Handy: Beim Ordnerwechsel stand manchmal kurz „Alles leer“, obwohl Mails drin waren – behoben.',
        ] },
    { nr: 23, datum: '02.12.2026', texte: [
            'Velocenter: Neue Mails vom Velocenter sortieren sich selbst – Lohnabrechnungen nach „Velocenter Abrechnungen“, Stunden-Auszüge nach „Velocenter Zeiten“, alles andere nach „Velocenter“.',
            'Velocenter-Newsletter: Kommt dieselbe Ausgabe nochmal (gleicher Betreff), bleibt nur die neueste im Ordner – die ältere geht in den Papierkorb (30 Tage zurückholbar).',
        ] },
    { nr: 22, datum: '02.12.2026', texte: [
            'Anhänge: Ein Klick auf ein PDF oder Bild zeigt es direkt als Vorschau über der Mail. Speichern geht oben mit einem Klick, Esc oder × schließt. (Braucht das neue Programm-Update – vorher wird wie bisher gespeichert.)',
        ] },
    { nr: 21, datum: '02.12.2026', texte: [
            'Papierkorb und Spam: Jede Mail hat direkt in der Zeile einen Zurückholen-Knopf (Pfeil) – ein Klick, und sie liegt wieder im Posteingang. Mit Rückgängig.',
            'Handy: In einer geöffneten Mail aus Papierkorb oder Spam holt der grüne Pfeil oben sie mit einem Tipp zurück in den Posteingang.',
        ] },
    { nr: 20, datum: '02.12.2026', texte: [
            'Suche gilt im Ordner, der links ausgewählt ist (z. B. nur im Papierkorb). Im ganzen Postfach suchst du über „Alle Mails“. Der Titel zeigt, wo gesucht wird.',
            'Ordner anklicken beendet eine laufende Suche.',
            'Die internen Abgleich-Entwürfe (PC ⇄ Handy) tauchen nicht mehr in Suchtreffern auf; Vorschau zeigt „Tiry\'s“ statt „Tiry&#39;s“.',
        ] },
    { nr: 19, datum: '01.12.2026', texte: [
            'Großer Prüf-Durchgang: über 60 Fehler gefunden und behoben – jeder mit einem eigenen Test.',
            'Papierkorb leeren mit einem Klick (endgültig, mit Rückfrage). Dafür einmal neu bei Google anmelden: Einstellungen → Konto → „Neu anmelden“.',
            'Nie mehr Mails von Kontakten oder Velocenter in den Spam, nur weil eine Signaturprüfung fehlschlägt.',
            'Versand-Infos, Bestellungen, Mahnungen und Codes bleiben überall im Posteingang – auch beim Aufräumen alter Mails.',
            'Antworten an Absender mit Komma im Namen („Mustermann, Max“) klappt; Weiterleiten nimmt die Anhänge mit.',
            'Fotos von iPhones und Anhänge aus Outlook werden vollständig angezeigt.',
            'Schmales Fenster: „Neue Mail“-Knopf oben; schneller Ordnerwechsel zeigt immer den richtigen Ordner.',
            'Handy: Zurück-Taste schließt genau das oberste Fenster; angefangene Mail geht nicht mehr ohne Rückfrage verloren.',
            'Abgleich PC ⇄ Handy verliert nichts mehr – auch Regeln, Einstellungen und Rückgängig kommen an.',
        ] },
    { nr: 18, datum: '01.12.2026', texte: [
            'Löschen ohne Animation: gelöschte Mails und Ordner verschwinden sofort, kein Funkenregen mehr – nichts hängt.',
        ] },
    { nr: 17, datum: '01.12.2026', texte: [
            'Spam-Ordner: neuer Knopf „Alles löschen“ (PC und Handy) – alles kommt in den Papierkorb, dort noch 30 Tage zurückholbar. Mails mit Stern bleiben. Mit Rückgängig.',
            '„Alles einordnen“ und „Alle gelesen“ stehen nur noch dort, wo sie Sinn ergeben (nicht mehr im Spam).',
        ] },
    { nr: 16, datum: '01.12.2026', texte: [
            'Neu: Ordner-Gedächtnis. Legst du eine Mail in einen deiner Ordner, merke ich mir das – ähnliche Mails vom selben Absender kommen künftig von selbst dorthin. Schickt eine Firma verschiedene Arten Mails, entscheidet der Betreff. Holst du eine zurück, lerne ich um.',
            'Was ich gelernt habe, steht unter „Deine Regeln“ → „Gelernt aus deinem Verschieben“ – mit „Vergessen“-Knopf.',
            'Was du am Handy oder direkt in Gmail verschiebst, lerne ich auch.',
            'PC: Beim Löschen springt die Liste nicht mehr nach oben.',
            'PC: Ausgewählte Ordner mit einem Klick oben („Abwählen“) oder Esc wieder abwählen; ein Ordnername öffnet den Ordner immer.',
        ] },
    { nr: 15, datum: '01.12.2026', texte: [
            'Antworten und Weiterleiten: Erst dein Text, dann Gruß und Kontakt – darunter sauber abgesetzt die ursprüngliche Mail mit „Am … schrieb …“. Keine „>“-Zeichen mehr im Text.',
            'Im Schreibfenster tippst du nur noch deinen eigenen Text; die ursprüngliche Mail steht schon so darunter, wie sie ankommt.',
            'Mails, die nur als Webseite kommen (z. B. Shops), werden als gut lesbarer Text zitiert.',
        ] },
    { nr: 14, datum: '01.12.2026', texte: [
            'Handy: Das Postfach hat jetzt dieselbe Nacht-Farbwelt wie der Aufräumer, das PC-Programm und deine Mails – Titel in Champagner, Wasser am unteren Rand.',
            'Der Aufräumer startet zuverlässig, auch wenn ein Teil der Anzeige fehlt.',
        ] },
    { nr: 13, datum: '01.12.2026', texte: [
            'Handy: unten überall dieselbe Leiste – Postfach, Ordner, Aufräumen, Suchen, Schreiben. Im Aufräumer stehen seine Bereiche (Übersicht, Prüfen, Absender, Regeln, Verlauf, Optionen) als Reiter oben.',
        ] },
    { nr: 12, datum: '30.11.2026', texte: [
            'Handy: Senden bricht nicht mehr mit „Failed to fetch“ ab – klappt der schnelle Weg nicht, geht die Mail automatisch über den normalen Weg raus. Gibt es wirklich ein Problem, steht der echte Grund da.',
        ] },
    { nr: 11, datum: '29.11.2026', texte: [
            'Mail-Design: Der See oben und „KONTAKT“ unten laufen jetzt fließend in den Hintergrund aus – keine sichtbare Bildkante mehr.',
        ] },
    { nr: 10, datum: '29.11.2026', texte: [
            'Versand-Infos und Bestellungen bleiben im Posteingang – egal von welchem Versanddienst. Du verschiebst oder löschst sie selbst.',
            'Werbung kommt jetzt in den Papierkorb (wie Spam und Betrug). Dort liegt sie noch 30 Tage, falls du etwas zurückholen willst.',
        ] },
    { nr: 9, datum: '29.11.2026', texte: [
            'Ordner mit kurzen Namen in Großbuchstaben (z. B. SKY, DHL, DPD, UPS, IKEA) funktionieren jetzt – vorher brach das Einordnen mit „Invalid label“ ab.',
        ] },
    { nr: 8, datum: '29.11.2026', texte: [
            'Großer Prüf-Durchgang: über 40 Fehler behoben.',
            'Google wird nicht mehr überlastet: weniger und nicht mehr so viele gleichzeitige Anfragen, PC und Handy laden sich nicht mehr gegenseitig neu.',
            'Bricht etwas ab, hängt nichts mehr auf „läuft“ – Knöpfe sind sofort wieder bereit.',
            'Rückgängig holt immer die richtige Aktion zurück und sagt ehrlich, wenn es nichts gibt.',
            'Meldungen sagen die Wahrheit: was nicht geklappt hat, steht dabei – mit Grund.',
            'Am Handy werden Eingaben in Einstellungen und Regeln nicht mehr gelöscht.',
        ] },
    { nr: 7, datum: '29.11.2026', texte: [
            'Neues Aussehen „Nachtsee“: Die ganze Oberfläche hat jetzt den Stil deiner Mails – Nacht, Wasser am Horizont, Titel in Champagner.',
            'Fährst du mit der Maus über eine Mail, spiegelt sich ihre Farbe als Licht auf dem Wasser.',
            '„Alles einordnen“ sagt jetzt ehrlich, wenn Google bremst und Mails nicht verschoben wurden – statt so zu tun, als wäre alles erledigt.',
            'Während du einordnest, pausieren die Hintergrund-Aufgaben, damit du Vorrang hast.',
            'Am Handy ist die Seite „Deine Regeln“ nicht mehr zu breit.',
        ] },
    { nr: 6, datum: '29.11.2026', texte: [
            'Löschen: Die Mail zerfällt in Licht und sinkt ins Wasser.',
            'Verschieben: Die Mail fliegt als Lichtstrahl in ihren Ordner.',
            'Ordner löschen: Der Ordner zerbricht in Splitter.',
            'Beim Einordnen zählt die Zahl jetzt Mail für Mail hoch.',
        ] },
    { nr: 5, datum: '29.11.2026', texte: [
            '„Alles einordnen“ ist viel schneller: Absender, die das Programm schon kennt, werden sofort einsortiert, ohne Google einzeln zu fragen.',
        ] },
    { nr: 4, datum: '29.11.2026', texte: [
            '„Alle wie vorgeschlagen“ in „Du entscheidest“ funktioniert jetzt.',
        ] },
    { nr: 3, datum: '29.11.2026', texte: [
            'Das Programm aktualisiert sich jetzt wie SparRadar: Neues an der Oberfläche kommt in Sekunden, ohne Download und ohne Neustart.',
            'Nach jedem Update erscheint dieses Fenster mit dem, was neu ist.',
            'Links unten steht immer die installierte Version.',
            'Leere Ordner verschwinden von selbst.',
        ] },
    { nr: 2, datum: '29.11.2026', texte: [
            'Kleinanzeigen-Anfragen gelten nicht mehr als Betrug und bleiben im Posteingang.',
            '„Weg damit“ reagiert sofort.',
            'Schreiben am Handy zeigt die ganze Mail wie am PC.',
        ] },
    { nr: 1, datum: '29.11.2026', texte: [
            'Sortiert wie Apple Mail: Belege (Bestellung, Versand, Rechnung) kommen in den Ordner „Belege“, Zeitkritisches bleibt im Posteingang.',
        ] },
];
const SCHLUESSEL = 'neuGesehen';
/** Neue Einträge seit dem letzten Mal (beim allerersten Start: nur der neueste). */
export function ungesehen() {
    let gesehen = -1;
    try {
        gesehen = Number(localStorage.getItem(SCHLUESSEL) ?? -1);
    }
    catch { /* egal */ }
    const neu = gesehen < 0 ? NEU.slice(0, 1) : NEU.filter((e) => e.nr > gesehen);
    return neu;
}
export function alsGesehen() {
    try {
        localStorage.setItem(SCHLUESSEL, String(Math.max(...NEU.map((e) => e.nr))));
    }
    catch { /* egal */ }
}
