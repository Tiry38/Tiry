/* Drehbuch – Schulungsfilm VELO DE VILLE Konfigurator 2027 (AEB · HUBᵉ · SEB).
   Jede Zahl ist live aus dem Konfigurator gelesen (Stand 04.12.2026), Quellen: FAKTEN-2027.md, VERGLEICH-26-27.md.
   sprich[]: ein Eintrag = ein Sprecher-Abschnitt (Beat). Beat 0 = Einleitung der Szene, Beat k = Element k erscheint.
   *Text* = orange Akzent im Bild. Im Sprechtext stehen Anzeige-Schreibweisen; die Aussprache macht tools/aussprache.js. */
window.DREHBUCH = {
kapitel: [
  { titel: 'Inhalt' },
  { titel: 'So ist der Konfigurator aufgebaut' },
  { titel: 'Neu 2027 auf einen Blick' },
  { titel: 'AEB im Detail' },
  { titel: 'HUBᵉ im Detail' },
  { titel: 'SEB im Detail' },
  { titel: 'Stolperfallen: Was sperrt was?' },
  { titel: 'Lieferzeit, Preis, Gewicht lesen' },
  { titel: 'Welches Rad für wen?' },
  { titel: 'Zum Merken' }
],
szenen: [
/* ===== 00 Einstieg ===== */
{ id: 's00', kap: 0, typ: 'titel', kopf: 'Der Konfigurator *2027*', unter: 'AEB · HUBᵉ · SEB – was neu ist, was sich ändert und wie man es sicher erklärt.', bild: 'aeb-pro-rot.png',
  sprich: [
    'Ein Konfigurator, drei Modellreihen, und ein paar Fallen, in die man nur einmal tappen sollte. In diesem Film gehen wir den Konfigurator von Velo de Ville für das Modelljahr 2027 komplett durch. Das sind die Stationen.',
    'Zuerst: Wie ist der Konfigurator aufgebaut?',
    'Dann: Was ist neu gegenüber 2026?',
    'Danach das AEB im Detail.',
    'Das HUBᵉ, eine ganz neue Reihe.',
    'Und das SEB.',
    'Dann die Stolperfallen. Also: Welche Auswahl sperrt andere Teile?',
    'Wie man Lieferzeit, Preis und Gewicht richtig liest.',
    'Welches Rad zu welchem Kunden passt.',
    'Und am Ende das Wichtigste zum Merken. Zwischendurch gibt es kurze Quizfragen. Mitraten lohnt sich.'
  ] },

/* ===== 01 Aufbau ===== */
{ id: 's10', kap: 1, typ: 'kapitel', kopf: 'So ist der Konfigurator *aufgebaut*', unter: 'Vom Modell bis zur gespeicherten Velo-ID.',
  sprich: ['Kapitel eins. Bevor wir über Neuheiten sprechen, schauen wir uns an, wie der Konfigurator funktioniert.'] },
{ id: 's11', kap: 1, typ: 'screenshot', kopf: 'Erst die *Kategorie*, dann das Modell', bild: 'shot-uebersicht-aeb.png',
  marken: [
    [0.03, 0.225, 0.1, 0.045, 'Kategorie', 'Allround heißt AEB, SUV heißt SEB, Urban Light ist das HUBᵉ.'],
    [0.025, 0.28, 0.32, 0.44, 'Modellkarte', 'Pro Modell eine Karte mit Bild und Farbvarianten.'],
    [0.025, 0.6, 0.25, 0.07, 'Eckdaten', 'Preis ab, maximaler Akku, Drehmoment und Rahmengrößen.'],
    [0.345, 0.79, 0.1, 0.04, 'MY26', 'Die PRO-Modelle von 2026 gibt es hier weiterhin zu konfigurieren.']
  ],
  sprich: [
    'Auf der Startseite wählt man zuerst E-Bikes. Dann sieht man alle Modelle, sortiert nach Kategorie.',
    'Die Kategorien sind wichtig: Allround ist das AEB, SUV ist das SEB, und das HUBᵉ steht unter Urban Light.',
    'Jedes Modell hat eine eigene Karte. Mit den Pfeilen blättert man durch weitere Bilder.',
    'Darunter stehen die Eckdaten: der Preis ab, der größte Akku, das maximale Drehmoment und die Rahmengrößen. Mit einem Klick auf Konfigurieren wählt man danach die Motorstufe.',
    'Und ganz wichtig: Die PRO-Modelle von 2026 stehen weiter im Konfigurator. Sie heißen dort AEB PRO MY26 und SEB PRO MY26.'
  ] },
{ id: 's12', kap: 1, typ: 'screenshot', kopf: 'Die *Konfigurationsseite*', bild: 'shot-akku.png',
  marken: [
    [0.07, 0.935, 0.73, 0.055, 'Sieben Reiter', 'Basis, Style, Pakete, Ergonomie, Komfort, Sicherheit, Zubehör.'],
    [0.625, 0.26, 0.305, 0.35, 'Option wählen', 'Antippen wählt. Das i öffnet die Beschreibung des Teils.'],
    [0.045, 0.79, 0.3, 0.075, 'Preis', 'Der Gesamtpreis zählt bei jeder Wahl live mit.'],
    [0.49, 0.8, 0.09, 0.1, 'Gewicht', 'Gewicht der aktuellen Konfiguration, Abweichung plus minus zehn Prozent.'],
    [0.18, 0.06, 0.145, 0.045, 'Velo-ID', 'Speichert die Konfiguration. Mit der Velo-ID lädt man sie jederzeit wieder.']
  ],
  sprich: [
    'So sieht die eigentliche Konfiguration aus. Links das Rad, rechts die Auswahl.',
    'Unten liegen die sieben Reiter. Man arbeitet sie von links nach rechts ab.',
    'Rechts wählt man die Teile. Ein Tipp auf eine Karte wählt sie aus. Das kleine i öffnet die Beschreibung von Velo de Ville.',
    'Der Preis zählt bei jeder Änderung live mit.',
    'Daneben steht das Gewicht der aktuellen Konfiguration. Velo de Ville schreibt dazu: Abweichung plus minus zehn Prozent.',
    'Und oben: Velo-ID speichern. Damit hat man die fertige Konfiguration als Nummer und kann sie jederzeit wieder laden.'
  ] },
{ id: 's13', kap: 1, typ: 'tafel', kopf: 'Sieben *Reiter*', marke: 'Was steht wo?', yPunkte: 330, dy: 92, kBreite: 330,
  punkte: [
    ['Basis', 'Akku, Display, Schaltung, *Rahmenform und Größe*'],
    ['Style', 'Rahmenfarbe, glänzend oder matt'],
    ['Pakete', 'Mehrere Teile auf einmal tauschen'],
    ['Ergonomie', 'Vorbau, Lenker, Sattel'],
    ['Komfort', 'Sattelstütze, Gabel, Bereifung'],
    ['Sicherheit', 'Bremsen, Licht, Schloss, GPS'],
    ['Zubehör', 'Frontzubehör, Ladegerät']
  ],
  sprich: [
    'Hier noch einmal alle sieben Reiter im Überblick.',
    'Basis: Akku, Display, Schaltung, und auch die Rahmenform mit der Größe.',
    'Style: die Rahmenfarbe, glänzend oder matt.',
    'Ausstattungspakete: Sie tauschen mehrere Teile auf einmal.',
    'Ergonomie: Vorbau, Lenker und Sattel.',
    'Komfort: Sattelstütze, Gabel und Bereifung.',
    'Sicherheit: Bremsen, Scheinwerfer, Rahmenschloss und GPS-Tracking.',
    'Und Zubehör: Frontzubehör und das Ladegerät. Welche Gruppen genau erscheinen, hängt vom Modell ab.'
  ] },
{ id: 's14', kap: 1, typ: 'quiz', frage: 'Wo stellt man die *Rahmengröße* ein?', antworten: ['Im Reiter Style', 'Im Reiter Basis', 'Im Reiter Ergonomie'], richtig: 1,
  erklaerung: 'Rahmenform und Größe stehen unter *Basis*, zusammen mit Akku, Display und Schaltung.',
  sprich: ['Erste Quizfrage. Wo stellt man die Rahmengröße ein? Im Reiter Style, im Reiter Basis, oder im Reiter Ergonomie?', 'Richtig ist B, der Reiter Basis. Dort stehen Rahmenform und Größe, zusammen mit Akku, Display und Schaltung.'], pausen: { 1: 6 } },

/* ===== 02 Neu 2027 ===== */
{ id: 's20', kap: 2, typ: 'kapitel', kopf: 'Neu in *2027*', unter: 'Leichter, mehr Akku, eine neue Reihe.',
  sprich: ['Kapitel zwei. Was ist neu im Modelljahr 2027?'] },
{ id: 's21', kap: 2, typ: 'tafel', kopf: 'Das Wichtigste *in fünf Zeilen*', marke: 'Laut Velo de Ville und Konfigurator', yPunkte: 360, dy: 110, kBreite: 260, giant: '27',
  punkte: [
    ['AEB PRO · SEB PRO', 'Rund *2 kg leichter*'],
    ['AEB PRO', 'Akkus bis *800 Wh*, mit Range Extender *1.050 Wh*'],
    ['HUBᵉ · HUBᵉ XS', 'Neue Reihe Urban Light, rund *19 kg*', 'Im Konfigurator: verfügbar ab Februar 2027'],
    ['PURE', 'Neu gestaltete Rahmen'],
    ['MY26', 'AEB PRO und SEB PRO 2026 bleiben konfigurierbar']
  ],
  sprich: [
    'Das Wichtigste in fünf Zeilen.',
    'AEB PRO und SEB PRO sind laut Velo de Ville rund zwei Kilo leichter geworden.',
    'Das AEB PRO bekommt Akkus bis 800 Wattstunden. Mit Range Extender sind es sogar 1050.',
    'Ganz neu ist das HUBᵉ, zusammen mit dem HUBᵉ XS. Ein leichtes Stadtrad mit rund 19 Kilo. Im Konfigurator steht dazu: verfügbar ab Februar 2027.',
    'Die PURE-Reihe bekommt neu gestaltete Rahmen.',
    'Und die PRO-Modelle von 2026 bleiben im Konfigurator. Man kann sie weiter konfigurieren.'
  ] },
{ id: 's22', kap: 2, typ: 'wandel', marke: 'Vorher · Nachher', kopf: 'Gleiches Modell, *2,2 kg* weniger', bildA: 'aeb-pro26-rot.png', bildB: 'aeb-pro-rot.png',
  labelA: 'AEB 990CX PRO · 2026', labelB: 'AEB 990CX PRO · 2027', wertA: 29.5, wertB: 27.3, stellen: 1, einheit: 'kg',
  differenz: 'Grundkonfiguration laut Konfigurator: *29,5 kg* auf *27,3 kg*.',
  sprich: ['Wie viel das ausmacht, sieht man im Konfigurator direkt. Hier das AEB 990 CX PRO von 2026, in der Grundkonfiguration 29,5 Kilo.', 'Und jetzt das 2027er.', 'Gleiche Motorstufe, Grundkonfiguration: 27,3 Kilo. Das sind 2,2 Kilo weniger.'] },
{ id: 's23', kap: 2, typ: 'vergleich', marke: 'AEB 990CX PRO', kopf: '2026 gegen *2027*', links: 'MY26', rechts: 'MY27',
  zeilen: [
    ['Preis ab', '3.999 €', '4.049 €'],
    ['Gewicht', '29,5 kg', '*27,3 kg*'],
    ['Akku', '500 · 625 Wh', '540 · 600 · *800 Wh*', 'neu'],
    ['Schaltung', 'ohne Di2', 'Nexus Di2 · CUES Di2', 'neu'],
    ['Gabel Serie', 'RST Volar', 'SR Suntour NCX32 mit Lockout'],
    ['Licht Serie', 'B&M MYC · 50 Lux', 'B&M Briq-S · 60 Lux'],
    ['Pakete', 'Premium · Style · Happy Size · Comfort', '+ *Lightweight* · *ABS*', 'neu']
  ],
  sprich: [
    'Jetzt Zeile für Zeile, das AEB 990 CX PRO, 2026 gegen 2027.',
    'Der Preis ab steigt um 50 Euro, von 3999 auf 4049 Euro.',
    'Das Gewicht sinkt um 2,2 Kilo.',
    'Die Akkus sind neu: Statt fünfhundert und sechshundertfünfundzwanzig Wattstunden gibt es jetzt fünfhundertvierzig, sechshundert und achthundert Wattstunden.',
    'Neu sind zwei elektronische Schaltungen: Shimano Nexus Di2 und Shimano CUES Di2.',
    'Serienmäßig kommt jetzt eine SR Suntour NCX32 Gabel mit Lockout.',
    'Der Serienscheinwerfer hat jetzt 60 statt 50 Lux.',
    'Und es gibt zwei neue Pakete: Lightweight und ABS.'
  ] },
{ id: 's24', kap: 2, typ: 'kunde', frage: 'Lohnt sich das *2026er* PRO noch?',
  antwort: 'Es startet etwas günstiger: das AEB 990CX PRO MY26 bei *3.999 €*, 50 € unter dem 2027er. Das neue ist dafür *2,2 kg leichter*, hat *800 Wh* und die Pakete *Lightweight* und *ABS*.',
  sprich: ['Eine Frage, die sicher kommt: Lohnt sich das 2026er PRO noch?', 'Die ehrliche Antwort: Es startet etwas günstiger. Das AEB 990 CX PRO von 2026 kostet ab 3999 Euro, also 50 Euro weniger. Das neue ist dafür 2,2 Kilo leichter, hat den 800-Wattstunden-Akku und die neuen Pakete Lightweight und ABS. Wer das braucht, nimmt 2027.'] },

/* ===== 03 AEB ===== */
{ id: 's30', kap: 3, typ: 'kapitel', kopf: 'Das *AEB*', unter: 'Allround. Vier Varianten von CLASSIC bis PRO.',
  sprich: ['Kapitel drei. Das AEB, die Allround-Reihe. Hier gibt es 2027 vier Varianten.'] },
{ id: 's31', kap: 3, typ: 'achse', marke: 'AEB 2027', kopf: 'Vier Varianten, *ein* Grundgedanke',
  raeder: [
    { name: 'CLASSIC', bild: 'aeb-classic-gelb.png', text: 'Teilintegrierter Akku, *leicht zu entnehmen*', werte: [['ab', '2.449 €'], ['Akku', '400–800 Wh'], ['Rahmen', 'Low S–XL']] },
    { name: 'CLASSIC XS', bild: 'aeb-classicxs-gruen.png', text: '*26 Zoll*, für kleinere Fahrer', werte: [['ab', '2.449 €'], ['Akku', '400–800 Wh'], ['Rahmen', 'XS']] },
    { name: 'PURE', bild: 'aeb-pure-blau.png', text: 'Die beliebtesten Optionen, *neue Rahmen*', werte: [['ab', '2.649 €'], ['Akku', '540 · 600 Wh'], ['Rahmen', 'Low · High']] },
    { name: 'PRO', bild: 'aeb-pro-rot.png', text: 'Die *größte Auswahl* aller Modelle', werte: [['ab', '3.549 €'], ['Akku', 'bis 1.050 Wh'], ['Rahmen', 'Low · Mid · High']] }
  ],
  sprich: [
    'Hier die vier AEB-Varianten nebeneinander.',
    'Das AEB CLASSIC: Der Akku ist teilintegriert und lässt sich besonders leicht herausnehmen. Ab 2449 Euro, Akku 400 bis 800 Wattstunden.',
    'Das AEB CLASSIC XS: gleiche Technik, aber mit 26-Zoll-Rädern und Rahmengröße XS. Für kleinere Fahrerinnen und Fahrer.',
    'Das AEB PURE: Es bietet die beliebtesten Optionen und 2027 neue Rahmen. Ab 2649 Euro, Akku 540 oder 600 Wattstunden.',
    'Und das AEB PRO: Kein Modell von Velo de Ville hat mehr Auswahl. Ab 3549 Euro, mit Range Extender bis 1050 Wattstunden.'
  ] },
{ id: 's32', kap: 3, typ: 'tafel', marke: 'Motorstufen', kopf: 'Die Zahl im Namen ist der *Motor*', bild: 'aeb-pro-rot.png', bildText: 'AEB 990CX PRO · Poppy Red', yPunkte: 380, dy: 112, kBreite: 150,
  punkte: [
    ['490', 'Active Line Plus · *60 Nm*', 'PRO ab 3.549 €'],
    ['890', 'Performance Line · *75 Nm*', 'PRO ab 3.699 €'],
    ['990PX', 'Performance Line PX · *90 Nm*', 'PRO ab 3.849 €'],
    ['990CX', 'Performance Line CX · *120 Nm*', 'PRO ab 4.049 €']
  ],
  sprich: [
    'Die Zahl im Modellnamen verrät den Motor. Beim AEB PRO und PURE heißen die Stufen 490, 890, 990 PX und 990 CX.',
    '490 ist die Bosch Active Line Plus mit 60 Newtonmetern. Das AEB PRO startet damit bei 3549 Euro.',
    '890 ist die Performance Line mit 75 Newtonmetern.',
    '990 PX ist die Performance Line PX mit 90 Newtonmetern.',
    'Und 990 CX ist die Performance Line CX mit bis zu 120 Newtonmetern. Beim CLASSIC heißen die Stufen übrigens 400, 800, 900 PX und 900 CX. Gleiche Motoren, anderer Name.'
  ] },
{ id: 's33', kap: 3, typ: 'optionen', marke: 'AEB PRO · Basis', kopf: 'Der *Akku*', gruppe: 'Akku', reiter: 'Basis', bild: 'aeb-pro-rot.png', preis: 4049, preisText: 'AEB 990CX PRO · Gesamtpreis',
  optionen: [['Bosch PowerTube 540 Wh', 'inkl.', 'g'], ['Bosch PowerTube 600 Wh', '169 €', 'y'], ['Bosch PowerTube 800 Wh', '479 €', 'g'], ['Bosch PowerMore 250 Wh Range Extender', '499 €', 'g']], start: 0,
  klick: [
    { o: 0, k: 'Serie', v: '540 Wh sind beim AEB PRO immer drin.' },
    { o: 2, k: 'Neu 2027', v: 'Der größte integrierte Akku: *800 Wh* für 479 €.', bild: 'aeb-pro-range.png', preis: 4528 },
    { o: 3, auch: [2], k: 'Range Extender', v: 'Zusätzlich zum Hauptakku. 800 + 250 = *1.050 Wh*.', bild: 'aeb-pro-800re.png', preis: 5027 }
  ],
  sprich: [
    'Jetzt gehen wir beim AEB PRO durch die wichtigsten Gruppen. Zuerst der Akku.',
    'Serienmäßig ist die Bosch PowerTube mit 540 Wattstunden verbaut.',
    'Neu ist die PowerTube mit 800 Wattstunden, für 479 Euro Aufpreis. Das ist der größte integrierte Akku.',
    'Und dann gibt es den Range Extender, den PowerMore mit 250 Wattstunden, für 499 Euro. Zusammen mit dem großen Akku sind bis zu 1050 Wattstunden möglich. Merkt euch den Range Extender. Er kommt bei den Stolperfallen wieder.'
  ] },
{ id: 's34', kap: 3, typ: 'optionen', marke: 'AEB PRO · Basis', kopf: 'Das *Display*', gruppe: 'Display', reiter: 'Basis', bild: 'aeb-pro-rot.png',
  optionen: [['Bosch Intuvia 200', 'inkl.', 'g'], ['Bosch Purion 200', '9 €', 'g'], ['Bosch Smartphone Grip', '69 €', 'g'], ['Bosch Kiox 300', '79 €', 'g'], ['Bosch Kiox 500', '119 €', 'g']], start: 0,
  klick: [
    { o: 0, k: 'Serie beim PRO', v: 'Intuvia 200 ist inklusive.' },
    { o: 4, k: 'Kiox 300 · Kiox 500', v: 'Dann erscheint die *Zusatzoption Purion 200*.' },
    { o: 2, k: 'Smartphone Grip', v: 'Das Handy wird zum Display. Nicht mit Di2, Enviolo AUTOMATiQ oder Rohloff E14.' }
  ],
  sprich: [
    'Das Display.',
    'Beim AEB PRO ist das Intuvia 200 schon inklusive.',
    'Wählt man ein Kiox 300 oder Kiox 500, erscheint eine Zusatzoption: das Purion 200 als zusätzliche Bedieneinheit.',
    'Beim Smartphone Grip wird das Handy zum Display. Achtung: Mit den elektronischen Schaltungen Di2, Enviolo AUTOMATiQ und Rohloff E14 verschwindet der Grip aus der Liste.'
  ] },
{ id: 's35', kap: 3, typ: 'optionen', marke: 'AEB PRO · Basis', kopf: 'Die *Schaltung*', gruppe: 'Schaltung', reiter: 'Basis', infoLinks: true,
  optionen: [['5 Gang Shimano Nexus Freilauf', '50 €', 'g'], ['Enviolo TR', '400 €', 'g'], ['14 Gang Rohloff', '1.900 €', 'g'], ['9 Gang Shimano CUES U4000', 'inkl.', 'g'], ['10 Gang Shimano CUES U6000', '50 €', 'g'], ['11 Gang Shimano CUES U8000', '150 €', 'g'], ['5 Gang Shimano Nexus Di2 Freilauf', '400 €', 'g'], ['11 Gang Shimano CUES Di2', '600 €', 'g'], ['Enviolo TR AUTOMATiQ', '750 €', 'g'], ['14 Gang Rohloff E14', '2.350 €', 'g']], start: 3,
  klick: [
    { o: 3, k: 'Serie', v: '9-Gang-Kettenschaltung Shimano CUES U4000.' },
    { o: 1, k: 'Nabe gewählt', v: 'Bei Nexus, Enviolo und Rohloff erscheint der Reiter *Antrieb*: Kette oder Riemen.' },
    { o: 7, k: 'Neu 2027', v: '*Di2*: elektronisch schalten, bei Nexus und CUES.' },
    { o: 8, k: 'Automatik', v: 'Enviolo AUTOMATiQ schaltet stufenlos und *von selbst*.' }
  ],
  sprich: [
    'Die Schaltung. Beim AEB PRO stehen zehn Schaltungen zur Wahl.',
    'Serie ist die 9-Gang-Kettenschaltung Shimano CUES U4000.',
    'Wählt man eine Nabenschaltung, also Nexus, Enviolo oder Rohloff, erscheint ein neuer Punkt: Antrieb. Dort entscheidet man zwischen Kette und Gates-Riemen.',
    'Neu 2027 sind die Di2-Varianten. Sie schalten elektronisch: die Nexus Di2 mit fünf Gängen für 400 Euro, und die CUES Di2 mit elf Gängen für 600 Euro.',
    'Und die Enviolo AUTOMATiQ für 750 Euro schaltet stufenlos und automatisch.'
  ] },
{ id: 's36', kap: 3, typ: 'optionen', marke: 'AEB PRO · Basis', kopf: 'Kette oder *Riemen*', gruppe: 'Antrieb', reiter: 'Basis', bild: 'aeb-pro-rot.png', preis: 4799, preisText: 'AEB 990CX PRO mit Enviolo TR AUTOMATiQ',
  optionen: [['Kette', 'inkl.', 'g'], ['Gates CDX Riemenantrieb', '299 €', 'g']], start: 0,
  klick: [{ o: 1, k: 'Gates CDX', v: 'Kein Öl, sehr wartungsarm. *Sperrt die Bremse CUES U8000 4-Kolben.*', bild: 'aeb-pro-gates.png', preis: 5098 }],
  legende: 'Getestet mit Enviolo TR AUTOMATiQ: Danach bleiben bei den Bremsen nur MT200 und MT420.',
  sprich: ['Der Antrieb erscheint nur mit Nabenschaltung.', 'Der Gates CDX Riemen kostet 299 Euro. Er braucht kein Öl und ist sehr wartungsarm. Aber: Mit Riemen fällt die Bremse Shimano CUES U8000 mit vier Kolben weg. Dann bleiben nur die MT200 und die MT420.'] },
{ id: 's37', kap: 3, typ: 'achse', marke: 'AEB PRO · Basis', kopf: 'Drei *Rahmenformen*',
  raeder: [
    { name: 'Low', bild: 'aeb-pro-rot.png', text: 'Tiefer Einstieg', werte: [['Größen', 'S bis XXL'], ['Körper', '1,55–2,05 m']] },
    { name: 'Mid', bild: 'aeb-pro-mid.png', text: 'Der Mittelweg', werte: [['Größen', 'M bis XL'], ['Körper', '1,60–1,95 m']] },
    { name: 'High', bild: 'aeb-pro-high.png', text: 'Hohes Oberrohr', werte: [['Größen', 'M bis XXL'], ['Körper', '1,60–2,05 m']] }
  ],
  sprich: [
    'Die Rahmenform. Beim AEB PRO gibt es drei.',
    'Low ist der tiefe Einstieg, von S bis XXL.',
    'Mid ist der Mittelweg, von M bis XL.',
    'Und High, der klassische hohe Rahmen, von M bis XXL. Neu 2027 sind Low in S und High in XXL. Die Körpergröße steht im Konfigurator direkt neben jeder Größe.'
  ] },
{ id: 's38', kap: 3, typ: 'tafel', marke: 'AEB PRO · Ausstattungspakete', kopf: 'Sechs *Pakete*', yPunkte: 330, dy: 98, kBreite: 230,
  punkte: [
    ['Premium · 649 €', 'Luftgabel, Parallelogramm-Stütze, 125 Lux, 4-Kolben, Schloss, 12-A-Lader'],
    ['Style · 59 €', 'Sattel, Reifen und Griffe in Braun'],
    ['Happy Size · 329 €', 'Belastbar bis *160 kg*'],
    ['Lightweight · 99 €', 'Leichtere Teile, *neu 2027*'],
    ['ABS · 689 €', 'Bosch ABS mit MT420, *neu 2027*', 'Nur mit 990PX und 990CX'],
    ['Comfort · 149 €', 'Aufrechter sitzen, mit Schloss']
  ],
  sprich: [
    'Die Ausstattungspakete. Ein Paket tauscht mehrere Teile auf einmal.',
    'Premium für 649 Euro: Luftfedergabel, gefederte Parallelogramm-Sattelstütze, Scheinwerfer mit 125 Lux, Vierkolben-Bremse, Rahmenschloss und das 12-Ampere-Ladegerät.',
    'Style für 59 Euro: Sattel, Reifen und Griffe in Braun. Ein Vintage-Look.',
    'Happy Size für 329 Euro: Damit ist das Rad bis 160 Kilo belastbar.',
    'Lightweight für 99 Euro, neu 2027: Luftgabel, leichtere Sattelstütze und Big Apple Reifen mit leichten Schläuchen.',
    'ABS für 689 Euro, ebenfalls neu: Bosch ABS mit der MT420 und einer stabilen Gabel mit Steckachse. Wichtig: ABS gibt es nur bei den Motorstufen 990 PX und 990 CX.',
    'Und Comfort für 149 Euro: für eine aufrechtere Sitzposition, inklusive Rahmenschloss.'
  ] },
{ id: 's39', kap: 3, typ: 'quiz', frage: 'AEB PRO mit *800 Wh* und *Frontkorb* – geht das?', antworten: ['Ja, beides zusammen', 'Nur mit Range Extender', 'Nein, gar nicht'], richtig: 0,
  erklaerung: '800 Wh und Frontkorb passen zusammen. Erst der *Range Extender* blendet das Frontzubehör aus.',
  sprich: ['Quizfrage. Ein Kunde will beim AEB PRO den 800-Wattstunden-Akku und den Frontkorb. Geht das?', 'Richtig ist A. 800 Wattstunden und Frontkorb gehen zusammen. Erst der Range Extender blendet das Frontzubehör aus, weil er vorne am Rahmen sitzt.'], pausen: { 1: 6 } },
{ id: 's3a', kap: 3, typ: 'tafel', marke: 'AEB PURE', kopf: 'PURE: der *Einstieg* mit neuen Rahmen', bild: 'aeb-pure-blau.png', bildText: 'AEB 890 PURE · Ocean Blue', yPunkte: 390, dy: 112, kBreite: 170,
  punkte: [
    ['Akku', 'PowerTube 540 Wh, optional 600 Wh', 'Akkucover schwarz'],
    ['Serie', 'LED Controller, 11-Gang Sunrace, 50 Lux'],
    ['Nicht dabei', 'Range Extender, Frontzubehör, ABS'],
    ['Aufpreise', 'Gelten zur Serie des PURE', 'z. B. Enviolo AUTOMATiQ 1.250 € statt 750 € beim PRO']
  ],
  sprich: [
    'Das AEB PURE. Es konzentriert sich auf die beliebtesten Optionen und ist der günstigere Einstieg mit Vollintegration.',
    'Der Akku: 540 Wattstunden, optional 600. Das Akkucover ist schwarz.',
    'Serienmäßig: der einfache LED Controller, eine 11-Gang-Schaltung von Sunrace und ein Scheinwerfer mit 50 Lux.',
    'Nicht dabei sind Range Extender, Frontzubehör und das ABS-Paket.',
    'Und ganz wichtig: Die Aufpreise beziehen sich auf die Serie des PURE. Darum kostet die Enviolo AUTOMATiQ hier 1250 Euro, beim PRO nur 750.'
  ] },
{ id: 's3b', kap: 3, typ: 'tafel', marke: 'AEB CLASSIC · CLASSIC XS', kopf: 'CLASSIC: Akku *raus, rein, los*', bild: 'aeb-classic-gelb.png', bildText: 'AEB 800 CLASSIC · Melon Yellow', yPunkte: 390, dy: 112, kBreite: 170,
  punkte: [
    ['Akku', 'PowerPack 400 · 540 · 800 Wh', '*Teilintegriert* – besonders leicht zu entnehmen'],
    ['Motoren', '400 · 800 · 900PX · 900CX'],
    ['Rahmen', 'Nur Low, S bis XL'],
    ['XS', '26 Zoll, Größe XS, Marathon-Reifen 47 mm']
  ],
  sprich: [
    'Das AEB CLASSIC. Der günstigste Einstieg in die Allround-Welt.',
    'Der Akku ist ein Bosch PowerPack mit 400, 540 oder 800 Wattstunden. Er ist teilintegriert und lässt sich besonders leicht herausnehmen.',
    'Die Motoren sind die gleichen wie beim PRO, sie heißen hier nur 400, 800, 900 PX und 900 CX.',
    'Als Rahmen gibt es nur Low, von S bis XL.',
    'Und das CLASSIC XS hat 26-Zoll-Räder und die Rahmengröße XS.'
  ] },
{ id: 's3c', kap: 3, typ: 'kunde', frage: 'Warum kostet das Kiox 500 beim *PURE mehr* als beim PRO?',
  antwort: 'Weil die Serie eine andere ist. Beim PRO ist das Intuvia 200 schon drin, beim PURE nur der LED Controller. Der Aufpreis zeigt immer den *Abstand zur Serie*: Kiox 500 kostet beim PRO 119 €, beim PURE 179 €.',
  sprich: ['Eine Kundenfrage, die man kennen sollte: Warum kostet das Kiox 500 beim PURE mehr als beim PRO?', 'Weil die Serie eine andere ist. Beim PRO ist das Intuvia 200 schon dabei, beim PURE nur der LED Controller. Der Aufpreis zeigt immer den Abstand zur Serie. Darum kostet das Kiox 500 beim PRO 119 Euro und beim PURE 179 Euro.'] },

/* ===== 04 HUBᵉ ===== */
{ id: 's40', kap: 4, typ: 'kapitel', kopf: 'Das *HUBᵉ*', unter: 'Neu 2027. Urban Light, rund 19 kg.',
  sprich: ['Kapitel vier. Das HUBᵉ. Eine komplett neue Reihe.'] },
{ id: 's41', kap: 4, typ: 'tafel', marke: 'HUBᵉ', kopf: 'Leicht. *Leise*. Für die Stadt.', bild: 'hube-lila.png', bildText: 'HUBᵉ · French Lavender', yPunkte: 380, dy: 104, kBreite: 170,
  punkte: [
    ['Motor', 'Bosch Hub Line · *45 Nm*', 'Hinterradnabenmotor'],
    ['Akku', '*360 Wh*, fest verbaut'],
    ['Gewicht', '19,9 kg im Konfigurator', 'Velo de Ville: rund 19 kg'],
    ['Reifen', 'Schwalbe Big Apple, 27,5 Zoll'],
    ['Preis', 'ab *2.299 €* · verfügbar ab Februar 2027']
  ],
  sprich: [
    'Das HUBᵉ ist ein leichtes Stadtrad.',
    'Der Motor ist der Bosch Hub Line, ein Nabenmotor im Hinterrad, mit 45 Newtonmetern.',
    'Der Akku hat 360 Wattstunden und ist fest verbaut. Darum gibt es beim HUBᵉ keine Akku-Auswahl.',
    'Das Gewicht: Im Konfigurator stehen 19,9 Kilo. Velo de Ville spricht von rund 19 Kilo.',
    'Serienmäßig rollt es auf breiten Schwalbe Big Apple Reifen in 27,5 Zoll.',
    'Der Preis startet bei 2299 Euro. Im Konfigurator steht: verfügbar ab Februar 2027.'
  ] },
{ id: 's42', kap: 4, typ: 'wandel', marke: 'Gewichtsvergleich', kopf: 'Vom AEB PRO zum *HUBᵉ*', bildA: 'aeb-pro-rot.png', bildB: 'hube-lila.png',
  labelA: 'AEB 990CX PRO', labelB: 'HUBᵉ', wertA: 27.3, wertB: 19.9, stellen: 1, einheit: 'kg',
  differenz: '*7,4 kg* leichter. Beim tiefen Einstieg dient die untere Strebe als *Tragegriff*.',
  sprich: ['Wie leicht das ist, merkt man im Vergleich. Links das AEB 990 CX PRO, 27,3 Kilo.', 'Jetzt das HUBᵉ.', '19,9 Kilo. Das sind 7,4 Kilo weniger. Und beim tiefen Einstieg dient die untere Strebe laut Velo de Ville als Tragegriff, zum Beispiel für den Weg in den Keller.'] },
{ id: 's43', kap: 4, typ: 'optionen', marke: 'HUBᵉ · Basis', kopf: 'Schaltung: *zwei Gänge* mit Riemen', gruppe: 'Schaltung', reiter: 'Basis', bild: 'hube-lila.png', preis: 2299, preisText: 'HUBᵉ · Gesamtpreis',
  optionen: [['11 Gang Sunrace', 'inkl.', 'g'], ['9 Gang Shimano CUES U4000', '400 €', 'g'], ['10 Gang Shimano CUES U6000', '500 €', 'g'], ['11 Gang Shimano CUES U8000', '600 €', 'y'], ['UTgear H2 inkl. Gates Riemenantrieb', '800 €', 'g']], start: 0,
  klick: [
    { o: 0, k: 'Serie', v: '11-Gang-Kettenschaltung von Sunrace.' },
    { o: 4, k: 'UTgear H2', v: '*Zwei Gänge* mit Gates-Riemen. Sehr wartungsarm.', bild: 'hube-gates.png', preis: 3099 }
  ],
  sprich: [
    'Bei der Schaltung gibt es eine Besonderheit.',
    'Serie ist eine 11-Gang-Kettenschaltung von Sunrace. Dazu kommen drei Shimano CUES Schaltungen.',
    'Und dann die UTgear H2, für 800 Euro. Das sind zwei Gänge, kombiniert mit dem Gates Riemenantrieb. Laut Velo de Ville perfekt für den Stadtalltag, und besonders wartungsarm.'
  ] },
{ id: 's44', kap: 4, typ: 'tafel', marke: 'HUBᵉ', kopf: 'Was das HUBᵉ *nicht* hat', yPunkte: 360, dy: 112, kBreite: 280, giant: 'HUB',
  punkte: [
    ['Akku-Auswahl', 'Keine – 360 Wh sind fest verbaut'],
    ['Frontträger', 'Nicht möglich'],
    ['Bremsen · GPS', 'Keine Auswahl im Konfigurator'],
    ['Licht', 'Serie 50 Lux, maximal Supernova Mini 3 mit 125 Lux'],
    ['Vario-Paket · 169 €', 'Speedlifter und Klapppedale: Lenker quer, Rad *schmal abstellen*']
  ],
  sprich: [
    'Damit es im Gespräch keine Überraschung gibt: Was hat das HUBᵉ nicht?',
    'Es gibt keine Akku-Auswahl. Die 360 Wattstunden sind fest verbaut.',
    'Ein Frontgepäckträger ist nicht möglich.',
    'Bremsen und GPS-Tracking kann man beim HUBᵉ nicht auswählen.',
    'Beim Licht ist der Supernova Mini 3 mit 125 Lux das Maximum.',
    'Dafür gibt es das Vario-Paket für 169 Euro: Ein Speedlifter und Klapppedale. Der Lenker lässt sich quer stellen, das Rad wird schmal und passt in jeden Flur.'
  ] },
{ id: 's45', kap: 4, typ: 'tafel', marke: 'HUBᵉ XS · HUBᵉ Anniversary', kopf: 'Klein und *limitiert*', bild: 'hube-anni.png', bildText: 'HUBᵉ Anniversary · Poppy Red', yPunkte: 380, dy: 112, kBreite: 220,
  punkte: [
    ['HUBᵉ XS', '*26 Zoll*, Rahmengröße XS', 'Low für 1,45–1,60 m · High für 1,50–1,60 m'],
    ['Anniversary', '60 Jahre Velo de Ville, *limitiert auf 1.000 Stück*'],
    ['Preis', '*2.499 €* statt 3.099 €', 'Sonderpreis laut Velo de Ville'],
    ['Im Konfigurator', 'Schaltung fest, weniger Gruppen · 20,2 kg']
  ],
  sprich: [
    'Zwei Varianten gibt es noch.',
    'Das HUBᵉ XS hat 26-Zoll-Räder und die Rahmengröße XS, für Körpergrößen ab etwa 1,45 Meter.',
    'Und das HUBᵉ Anniversary. Velo de Ville feiert 60 Jahre, und dieses Sondermodell ist auf 1000 Stück limitiert.',
    'Der Sonderpreis laut Velo de Ville: 2499 Euro statt 3099 Euro.',
    'Im Konfigurator ist die Schaltung beim Anniversary fest. Man wählt dort vor allem Display, Rahmen und Komfortteile.'
  ] },
{ id: 's46', kap: 4, typ: 'quiz', frage: 'Wie viel Akku hat das *HUBᵉ*?', antworten: ['360 Wh, fest verbaut', '540 Wh, herausnehmbar', '400 bis 800 Wh, wählbar'], richtig: 0,
  erklaerung: '*360 Wh*, fest verbaut. Darum fehlt beim HUBᵉ die Akku-Gruppe im Reiter Basis.',
  sprich: ['Quizfrage. Wie viel Akku hat das HUBᵉ?', 'Richtig ist A. 360 Wattstunden, fest verbaut. Darum fehlt beim HUBᵉ die Akku-Gruppe.'], pausen: { 1: 6 } },
{ id: 's47', kap: 4, typ: 'kunde', frage: 'Ich wohne im *dritten Stock* ohne Aufzug.',
  antwort: 'Dann ist das HUBᵉ spannend: *19,9 kg* laut Konfigurator, und beim tiefen Einstieg dient die untere Strebe als *Tragegriff*. Mit dem Vario-Paket passt es quer in den Flur.',
  sprich: ['Eine typische Situation. Der Kunde sagt: Ich wohne im dritten Stock, ohne Aufzug.', 'Dann ist das HUBᵉ genau richtig. 19,9 Kilo laut Konfigurator, und beim tiefen Einstieg ist die untere Strebe ein Tragegriff. Mit dem Vario-Paket stellt man den Lenker quer, und das Rad passt in den Flur.'] },

/* ===== 05 SEB ===== */
{ id: 's50', kap: 5, typ: 'kapitel', kopf: 'Das *SEB*', unter: 'SUV. Breite 27,5-Zoll-Reifen, mehr Grip.',
  sprich: ['Kapitel fünf. Das SEB. Die SUV-Reihe, mit breiten Reifen für Schotter und Waldwege.'] },
{ id: 's51', kap: 5, typ: 'achse', marke: 'SEB 2027', kopf: 'Drei Varianten',
  raeder: [
    { name: 'CLASSIC', bild: 'seb-classic-petrol.png', text: 'Teilintegrierter Akku, *Einstieg*', werte: [['ab', '2.449 €'], ['Akku', '400–800 Wh'], ['Rahmen', 'Low S–XL']] },
    { name: 'PURE', bild: 'seb-pure-rot.png', text: 'Beliebteste Optionen, *neue Rahmen*', werte: [['ab', '2.649 €'], ['Akku', '540 · 600 Wh'], ['Rahmen', 'Low · High']] },
    { name: 'PRO', bild: 'seb-pro-gruen.png', text: '*Größte Auswahl* im SUV-Bereich', werte: [['ab', '3.599 €'], ['Akku', 'bis 1.050 Wh'], ['Rahmen', 'Low · Mid · High']] }
  ],
  sprich: [
    'Das SEB gibt es in drei Varianten. Das Prinzip kennt ihr schon vom AEB.',
    'Das SEB CLASSIC mit teilintegriertem Akku, ab 2449 Euro.',
    'Das SEB PURE mit den beliebtesten Optionen und neuen Rahmen, ab 2649 Euro.',
    'Und das SEB PRO mit der größten Auswahl im SUV-Bereich, ab 3599 Euro, mit Range Extender bis 1050 Wattstunden.'
  ] },
{ id: 's52', kap: 5, typ: 'wandel', marke: 'Vorher · Nachher', kopf: 'SEB PRO: *2,8 kg* leichter', bildA: 'seb-pro26-gruen.png', bildB: 'seb-pro-gruen.png',
  labelA: 'SEB 990CX PRO · 2026', labelB: 'SEB 990CX PRO · 2027', wertA: 30.6, wertB: 27.8, stellen: 1, einheit: 'kg',
  differenz: 'Grundkonfiguration laut Konfigurator: *30,6 kg* auf *27,8 kg*.',
  sprich: ['Beim SEB PRO ist der Sprung noch größer. Das 990 CX PRO von 2026 wiegt in der Grundkonfiguration 30,6 Kilo.', 'Jetzt das 2027er.', '27,8 Kilo. 2,8 Kilo weniger.'] },
{ id: 's53', kap: 5, typ: 'vergleich', marke: 'SEB 990CX PRO', kopf: '2026 gegen *2027*', links: 'MY26', rechts: 'MY27',
  zeilen: [
    ['Preis ab', '4.049 €', '4.099 €'],
    ['Gabel Serie', 'RST Blade R · 100 mm', 'SR Suntour MAG 32 · Lockout'],
    ['Gabel Option', 'RST Blade TNL-F · Blade Pro Air', 'Mobie 34 Air · *FOX 34 AWL*', 'neu'],
    ['Licht Option', 'B&M IQ-X · 150 Lux', 'Supernova Mini 3 · *M99 Pro 2*', 'neu'],
    ['Schaltung', 'ohne Di2', 'Nexus Di2 · CUES Di2', 'neu'],
    ['Pakete', 'Premium · Style · Happy Size 160 · Comfort', '+ *Cross · Vario · ABS · Lightweight* · Happy Size 180', 'neu']
  ],
  sprich: [
    'Und die Unterschiede im Detail.',
    'Der Preis ab steigt um 50 Euro, auf 4099 Euro.',
    'Serienmäßig kommt jetzt eine SR Suntour MAG 32 mit Lockout und Steckachse.',
    'Als Option gibt es die Mobie 34 Air, und neu sogar eine FOX 34.',
    'Beim Licht kommen der Supernova Mini 3 und das M99 Pro 2 mit Fernlicht dazu.',
    'Auch hier neu: Nexus Di2 und CUES Di2.',
    'Und die Pakete: Neu sind Cross, Vario, ABS und Lightweight. Happy Size geht jetzt bis 180 Kilo.'
  ] },
{ id: 's54', kap: 5, typ: 'optionen', marke: 'SEB PRO · Ausstattungspakete', kopf: 'Acht *Pakete*', gruppe: 'Ausstattungspakete', reiter: 'SEB 990CX PRO', bild: 'seb-pro-gruen.png',
  optionen: [['Premium', '679 €'], ['Style', '59 €'], ['Happy Size 180', '329 €'], ['Lightweight', '59 €'], ['Cross', 'inkl.'], ['Comfort', '149 €'], ['ABS', '679 €'], ['Vario', '139 €']],
  klick: [
    { o: 4, bild: 'seb-pro-cross.png', k: 'Cross · inkl.', v: 'Offroad: Mobie 34 Air, Johnny Watts 65 mm – *ohne* Gepäckträger, Licht und Schutzbleche.' },
    { o: 2, k: 'Happy Size 180', v: 'Belastbar bis *180 kg*.' },
    { o: 7, k: 'Vario', v: 'Speedlifter: Lenker werkzeuglos höher und um 90° drehbar.' }
  ],
  sprich: [
    'Beim SEB PRO gibt es acht Pakete. Drei davon schauen wir uns genauer an.',
    'Cross, ohne Aufpreis. Es macht das SEB zum Offroader, mit Mobie 34 Luftgabel und Johnny Watts Reifen in 65 Millimetern. Aber Achtung: ohne Gepäckträger, ohne Licht und ohne Schutzbleche. Das unbedingt mit dem Kunden besprechen.',
    'Happy Size 180: Das Rad ist dann bis 180 Kilo belastbar.',
    'Und Vario, für 139 Euro: Mit dem Speedlifter lässt sich der Lenker ohne Werkzeug in der Höhe verstellen und um 90 Grad drehen.'
  ] },
{ id: 's55', kap: 5, typ: 'tafel', marke: 'SEB PURE · SEB CLASSIC', kopf: 'PURE und CLASSIC', bild: 'seb-pure-rot.png', bildText: 'SEB 890 PURE · Ruby Red', yPunkte: 390, dy: 112, kBreite: 190,
  punkte: [
    ['Reifen', 'Schwalbe Johnny Watts, 60 mm, 27,5 Zoll'],
    ['PURE', '540 oder 600 Wh · Low S–XL, High M–XXL', 'Luftgabel Mobie 34 Air als Option, 169 €'],
    ['CLASSIC', 'PowerPack 400 · 540 · 800 Wh', 'Teilintegriert · nur Low, S bis XL'],
    ['Leichtester', 'SEB PURE: *26,2 kg* im Konfigurator']
  ],
  sprich: [
    'Zum Schluss PURE und CLASSIC beim SEB.',
    'Beide rollen serienmäßig auf Schwalbe Johnny Watts Reifen mit 60 Millimetern.',
    'Das PURE hat 540 oder 600 Wattstunden, und die Luftfedergabel Mobie 34 Air gibt es als Option.',
    'Das CLASSIC hat den teilintegrierten PowerPack mit bis zu 800 Wattstunden, und nur den tiefen Einstieg.',
    'Übrigens: Das leichteste SEB im Konfigurator ist das SEB PURE mit 26,2 Kilo.'
  ] },
{ id: 's56', kap: 5, typ: 'quiz', frage: 'Welches Paket gibt es nur beim *SEB PRO*?', antworten: ['Comfort', 'Cross', 'Style'], richtig: 1,
  erklaerung: '*Cross* gibt es in diesen drei Reihen nur beim SEB PRO. Comfort und Style gibt es fast überall.',
  sprich: ['Quizfrage. Welches Paket gibt es nur beim SEB PRO?', 'Richtig ist B, das Cross-Paket. Comfort und Style gibt es bei fast allen Modellen.'], pausen: { 1: 6 } },

/* ===== 06 Stolperfallen ===== */
{ id: 's60', kap: 6, typ: 'kapitel', kopf: 'Was sperrt *was*?', unter: 'Jede Wahl einzeln im Konfigurator getestet.',
  sprich: ['Kapitel sechs. Die Stolperfallen. Jede Option wurde dafür einzeln im Konfigurator getestet.'] },
{ id: 's61', kap: 6, typ: 'warnung', kopf: 'Basis: *vier* Fälle', faelle: [
    ['Range Extender', 'Frontzubehör verschwindet'],
    ['Di2 · AUTOMATiQ · Rohloff E14 (AEB PRO)', 'Smartphone Grip fällt weg'],
    ['Nabenschaltung', 'Neuer Punkt *Antrieb*: Kette oder Riemen', 'dafür neu'],
    ['Gates-Riemen', 'Bremse CUES U8000 4-Kolben fällt weg']
  ],
  sprich: [
    'Zuerst der Reiter Basis. Vier Fälle muss man kennen.',
    'Wählst du den Range Extender, verschwindet das Frontzubehör.',
    'Wählst du beim AEB PRO eine Di2, die Enviolo AUTOMATiQ oder die Rohloff E14, fällt der Smartphone Grip weg.',
    'Wählst du eine Nabenschaltung, erscheint der neue Punkt Antrieb. Dort geht es um Kette oder Riemen.',
    'Und wählst du den Gates-Riemen, fällt die Bremse CUES U8000 mit vier Kolben weg.'
  ] },
{ id: 's62', kap: 6, typ: 'warnung', kopf: 'Pakete gegen *Einzelteile*', faelle: [
    ['Ein Paket', 'Die meisten anderen Pakete und die getauschten Teile sind gesperrt'],
    ['Anderen Vorbau oder Lenker', 'Comfort und Happy Size verschwinden'],
    ['Speedlifter (AEB PRO)', 'Luftgabel NRX32 Air fällt weg'],
    ['Stuttgarter Lenker', 'Turntec Blinker fällt weg']
  ],
  sprich: [
    'Jetzt Pakete gegen Einzelteile. Hier passieren die meisten Fehler.',
    'Wählst du ein Paket, sind die meisten anderen Pakete und alle Teile, die das Paket tauscht, gesperrt.',
    'Umgekehrt genauso: Wählst du einen anderen Vorbau oder Lenker, verschwinden zum Beispiel das Comfort- und das Happy-Size-Paket.',
    'Beim AEB PRO sperrt der Speedlifter-Vorbau die Luftgabel NRX32 Air.',
    'Und der Stuttgarter Lenker sperrt den Turntec Blinker.'
  ] },
{ id: 's63', kap: 6, typ: 'tafel', marke: 'Profi-Tipp', kopf: 'Erst *Pakete*, dann Teile', yPunkte: 380, dy: 120, kBreite: 220, giant: '1→2',
  punkte: [
    ['Schritt 1', 'Mit dem Kunden klären: Passt ein *Paket*?'],
    ['Schritt 2', 'Paket wählen, danach die *übrigen Teile* einzeln'],
    ['Schritt 3', 'Zum Schluss Zubehör und Farbe prüfen, dann *Velo-ID speichern*']
  ],
  sprich: [
    'Daraus folgt ein einfacher Profi-Tipp: erst Pakete, dann Einzelteile.',
    'Schritt eins: Mit dem Kunden klären, ob ein Paket passt.',
    'Schritt zwei: das Paket wählen, und erst danach die übrigen Teile einzeln.',
    'Schritt drei: Zubehör und Farbe prüfen, und dann die Velo-ID speichern. So muss man nichts doppelt einstellen.'
  ] },
{ id: 's64', kap: 6, typ: 'quiz', frage: 'Stuttgarter Lenker gewählt. Was *fällt weg*?', antworten: ['Turntec Blinker', 'Range Extender', 'Kiox 500'], richtig: 0,
  erklaerung: 'Mit dem Stuttgarter Lenker verschwindet der *Busch & Müller Turntec Blinker*.',
  sprich: ['Quizfrage. Der Kunde wählt den Stuttgarter Lenker. Was fällt weg?', 'Richtig ist A, der Turntec Blinker von Busch und Müller.'], pausen: { 1: 6 } },

/* ===== 07 Lieferzeit, Preis, Gewicht ===== */
{ id: 's70', kap: 7, typ: 'kapitel', kopf: 'Lieferzeit, Preis, *Gewicht*', unter: 'Drei Zahlen, die jeder Kunde fragt.',
  sprich: ['Kapitel sieben. Lieferzeit, Preis und Gewicht. Drei Zahlen, nach denen jeder Kunde fragt.'] },
{ id: 's71', kap: 7, typ: 'optionen', marke: 'Lieferampel', kopf: 'Grün oder *Gelb*', gruppe: 'Akku', reiter: 'SEB 990CX PRO', bild: 'seb-pro-gruen.png',
  optionen: [['Bosch PowerTube 540 Wh', 'inkl.', 'g'], ['Bosch PowerTube 600 Wh', '169 €', 'y'], ['Bosch PowerTube 800 Wh', '479 €', 'g'], ['Bosch PowerMore 250 Wh Range Extender', '499 €', 'g']], start: 0,
  klick: [
    { o: 0, k: 'Grüner Punkt', v: 'Teil verfügbar: Lieferung in *2–6 Wochen*.' },
    { o: 1, k: 'Gelber Punkt', v: 'Teil im Zulauf: *6–12 Wochen*. Eine Händleranfrage kann das laut Velo de Ville verkürzen.' }
  ],
  sprich: [
    'Neben jeder Option sitzt ein farbiger Punkt. Das ist die Lieferampel.',
    'Grün heißt: Das Teil ist verfügbar. Die Lieferung dauert dann zwei bis sechs Wochen.',
    'Gelb heißt: Das Teil ist im Zulauf. Dann sind es sechs bis zwölf Wochen. Ein einziges gelbes Teil kann also die ganze Lieferzeit verlängern. Velo de Ville schreibt dazu: Eine Anfrage beim Fachhändler kann helfen, die Lieferzeit deutlich zu verkürzen.'
  ] },
{ id: 's72', kap: 7, typ: 'tafel', marke: 'Preis und Gewicht', kopf: 'Zahlen *richtig* lesen', yPunkte: 360, dy: 120, kBreite: 220,
  punkte: [
    ['Preis', 'Zählt bei jeder Wahl live mit'],
    ['Aufpreis', 'Immer der Abstand zur *Serie* dieses Modells'],
    ['Gewicht', 'Gilt für die aktuelle Konfiguration, *± 10 %*'],
    ['Website', 'Grundgewichte dort können abweichen', 'z. B. SEB PRO: Website ab 28,3 kg, Konfigurator 27,8 kg']
  ],
  sprich: [
    'Und so liest man Preis und Gewicht.',
    'Der Preis zählt bei jeder Auswahl live mit.',
    'Jeder Aufpreis ist der Abstand zur Serie genau dieses Modells. Das haben wir beim Display gesehen.',
    'Das Gewicht gilt für die aktuelle Konfiguration. Velo de Ville gibt plus minus zehn Prozent an.',
    'Und auf der Website stehen Grundgewichte, die etwas abweichen können. Beim SEB PRO steht dort ab 28,3 Kilo, im Konfigurator 27,8. Im Gespräch nennt man am besten den Wert der fertigen Konfiguration.'
  ] },
{ id: 's73', kap: 7, typ: 'kunde', frage: 'Mein Rad ist *schwerer* als auf der Website!',
  antwort: 'Die Website zeigt ein Grundgewicht. Jedes Teil, das man wählt, verändert das Gewicht. Der Konfigurator zeigt das Gewicht *deiner* Konfiguration, mit ± 10 % Toleranz.',
  sprich: ['Und wenn der Kunde sagt: Mein Rad ist schwerer als auf der Website?', 'Dann erklärt man: Die Website zeigt ein Grundgewicht. Jedes gewählte Teil verändert das Gewicht. Ein Enviolo AUTOMATiQ macht das AEB 990 CX PRO zum Beispiel von 27,3 auf 29,1 Kilo. Der Konfigurator zeigt immer das Gewicht der eigenen Konfiguration, mit plus minus zehn Prozent.'] },

/* ===== 08 Welches Rad für wen ===== */
{ id: 's80', kap: 8, typ: 'kapitel', kopf: 'Welches Rad für *wen*?', unter: 'Drei Reihen, drei typische Kunden.',
  sprich: ['Kapitel acht. Welches Rad passt zu welchem Kunden?'] },
{ id: 's81', kap: 8, typ: 'achse', marke: 'Direktvergleich', kopf: 'AEB · HUBᵉ · *SEB*',
  raeder: [
    { name: 'AEB', bild: 'aeb-pro-rot.png', text: 'Alltag und Touren, *Gepäck*, größte Auswahl', werte: [['ab', '2.449 €'], ['Motor', 'bis 120 Nm'], ['Akku', 'bis 1.050 Wh']] },
    { name: 'HUBᵉ', bild: 'hube-lila.png', text: 'Stadt, kurze Wege, *tragen*', werte: [['ab', '2.299 €'], ['Motor', '45 Nm'], ['Akku', '360 Wh']] },
    { name: 'SEB', bild: 'seb-pro-gruen.png', text: 'Schotter, Waldwege, *breite Reifen*', werte: [['ab', '2.449 €'], ['Motor', 'bis 120 Nm'], ['Akku', 'bis 1.050 Wh']] }
  ],
  sprich: [
    'Die drei Reihen im direkten Vergleich.',
    'Das AEB ist der Allrounder. Alltag, Touren, Gepäck. Und beim PRO die größte Auswahl.',
    'Das HUBᵉ ist für die Stadt: kurze Wege, leicht, gut zu tragen.',
    'Und das SEB ist für alle, die auch auf Schotter und Waldwegen fahren. Breite Reifen, mehr Grip, mehr Komfort.'
  ] },
{ id: 's82', kap: 8, typ: 'kunde', frage: 'Wir fahren *Mehrtagestouren* mit Gepäck.',
  antwort: '*AEB PRO*: 800 Wh, bei Bedarf Range Extender bis 1.050 Wh. Viel Gepäck oder schwerer Fahrer? Happy Size bis 160 kg.',
  sprich: ['Kunde eins: Wir fahren Mehrtagestouren, mit Gepäck.', 'Das ist ein AEB PRO. 800 Wattstunden, und bei Bedarf der Range Extender bis 1050. Wenn das Gesamtgewicht hoch wird, das Happy-Size-Paket bis 160 Kilo.'] },
{ id: 's83', kap: 8, typ: 'kunde', frage: 'Acht Kilometer zur Arbeit, und abends *in den Keller*.',
  antwort: '*HUBᵉ*: 19,9 kg, 360 Wh reichen für den Alltag. Mit UTgear H2 und Gates-Riemen kaum Wartung.',
  sprich: ['Kunde zwei: acht Kilometer zur Arbeit, und abends muss das Rad in den Keller.', 'Das ist ein HUBᵉ. 19,9 Kilo, und für den Weg zur Arbeit reichen 360 Wattstunden gut. Mit der UTgear H2 und dem Gates-Riemen braucht es kaum Wartung.'] },
{ id: 's84', kap: 8, typ: 'kunde', frage: 'Ich will auch mal *in den Wald*. Robust soll es sein.',
  antwort: '*SEB PRO*: Johnny Watts 60 mm, Gabel mit Lockout und Steckachse, optional Mobie 34 Air oder FOX 34. Cross-Paket nur, wenn Licht und Schutzbleche nicht gebraucht werden.',
  sprich: ['Kunde drei: Ich will auch mal in den Wald. Robust soll es sein.', 'Das ist ein SEB PRO. Breite Johnny Watts Reifen, eine Gabel mit Lockout und Steckachse, und als Option die Mobie 34 Air oder die FOX 34. Das Cross-Paket nur, wenn Licht und Schutzbleche wirklich nicht gebraucht werden.'] },

/* ===== 09 Merken ===== */
{ id: 's90', kap: 9, typ: 'merken', kopf: 'Sieben Sätze *zum Merken*', dy: 92,
  punkte: [
    'Rahmen, Akku, Display, Schaltung: alles unter *Basis*.',
    'AEB PRO und SEB PRO 2027: rund *2 kg leichter*, Akku bis 800 Wh.',
    'HUBᵉ: *45 Nm*, 360 Wh fest, rund 20 kg, ab Februar 2027.',
    'Pakete sperren Einzelteile: *erst Pakete*, dann Teile.',
    'Range Extender heißt: *kein Frontzubehör*.',
    'Aufpreise gelten immer zur *Serie* des Modells.',
    'Gelber Punkt: *6–12 Wochen* Lieferzeit.'
  ],
  sprich: [
    'Zum Schluss sieben Sätze zum Merken.',
    'Eins: Rahmen, Akku, Display und Schaltung stehen alle unter Basis.',
    'Zwei: AEB PRO und SEB PRO sind 2027 rund zwei Kilo leichter, mit Akkus bis 800 Wattstunden.',
    'Drei: Das HUBᵉ hat 45 Newtonmeter, 360 Wattstunden fest verbaut, wiegt rund 20 Kilo und kommt ab Februar 2027.',
    'Vier: Pakete sperren Einzelteile. Also erst Pakete, dann Teile.',
    'Fünf: Range Extender heißt kein Frontzubehör.',
    'Sechs: Aufpreise gelten immer zur Serie des Modells.',
    'Und sieben: Ein gelber Punkt bedeutet sechs bis zwölf Wochen Lieferzeit.'
  ] },
{ id: 's91', kap: 9, typ: 'titel', kopf: 'Jetzt *selbst* ausprobieren', unter: 'Konfigurator öffnen, eine Kundenkonfiguration nachbauen, Velo-ID speichern.', bild: 'hube-lila.png', ende: true,
  sprich: ['Der beste Test kommt jetzt: Öffne den Konfigurator, bau eine Konfiguration nach, die du gerade im Kopf hast, und speichere sie als Velo-ID. Dann sitzt das Wissen.'], nach: 4 }
]
};
