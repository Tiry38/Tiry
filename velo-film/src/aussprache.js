'use strict';
// Aussprache-Wörterbuch: macht aus Anzeige-Text einen Sprechtext, den die deutsche Stimme fehlerfrei spricht.
// Reihenfolge zählt: längere/spezifischere Einträge zuerst. Erweiterbar über lexikon-eigen.json im Datenordner.

const LEX = [
  // Rahmen & Größen
  [/\((\d),(\d{2})\s*-\s*(\d),(\d{2})\s*m\)/g, 'für $1 Meter $2 bis $3 Meter $4'], [/\bLow\b/g, 'Lou'], [/\bHigh\b/g, 'Hai'], [/\bMid\b/g, 'Mitt'], [/\b(Lou|Hai|Mitt)\s*·\s*/g, '$1, Größe '],
  [/(\d+)\s*\/\s*(\d+)\s*Lux Fernlicht/gi, '$1 Lux, Fernlicht $2 Lux'], [/\bmax\.\s*/gi, 'maximal '], [/\bVDV\b/g, 'Welo de Will'], [/\bTR\b/g, 'T R'],
  [/\bNCX(\d*)/g, 'N C X $1'], [/\bNRX(\d*)/g, 'N R X $1'], [/\bMT(\d+)/g, 'M T $1'], [/\bDSP\b/g, 'D S P'], [/\bXL\b/g, 'X L'],
  // Marken & Systeme
  [/Velo de Ville|VELO DE VILLE/gi, 'Welo de Will'],
  [/\bVELOMATE\b/gi, 'Welomäit'], [/\bVELOWALLET\b/gi, 'Welo Wollet'], [/\bVELO ID\b/gi, 'Welo Ei Di'],
  [/Busch\s*&\s*Müller/gi, 'Busch und Müller'], [/\bby\.Schulz\b/gi, 'bei Schulz'],
  [/\bSR Suntour\b/g, 'S R Santur'], [/\bSuntour\b/g, 'Santur'],
  [/PowerTube/gi, 'Pauer Tjub'], [/PowerMore/gi, 'Pauer Mohr'], [/PowerPack/gi, 'Pauer Päck'],
  [/Performance Line/gi, 'Pörformens Lain'], [/Active Line Plus/gi, 'Äktiv Lain Plass'], [/Active Line/gi, 'Äktiv Lain'], [/Cargo Line/gi, 'Kargo Lain'],
  [/Smart System/gi, 'Smart Süstem'], [/\bFlow App\b/gi, 'Flou Äpp'], [/\beShift\b/g, 'i Schift'], [/\bABS Pro\b/g, 'A B S Pro'],
  [/Range Extender/gi, 'Reindsch Extender'], [/Smartphone Grip/gi, 'Smartfon Grip'],
  [/\bKiox\b/g, 'Ki Ox'], [/\bPurion\b/g, 'Purion'], [/\bIntuvia\b/g, 'Intuwia'], [/\bNyon\b/g, 'Nijon'],
  [/AUTOMATiQ/gi, 'Automatik'], [/\bEnviolo\b/gi, 'Enwiolo'], [/\bRohloff\b/g, 'Rohloff'],
  [/\bGates\b/g, 'Geits'], [/\bCDX\b/g, 'C D X'], [/\bCUES\b/g, 'Kjus'], [/\bDi2\b/g, 'D i 2'], [/\bE14\b/g, 'E 14'],
  [/\bShimano\b/g, 'Schimano'], [/\bSchwalbe\b/g, 'Schwalbe'], [/Marathon E Plus/gi, 'Marathon E Plass'], [/Marathon Plus/gi, 'Marathon Plass'],
  [/Green Marathon/gi, 'Grien Marathon'], [/Big Apple/gi, 'Big Äppel'], [/\bMotion\b/g, 'Mouschen'], [/\bEnergizer\b/g, 'Enerdschaiser'],
  [/Supernova/gi, 'Supernowa'], [/\bM99\b/g, 'M 99'], [/\bMini 3\b/g, 'Mini 3'], [/\bDaylight\b/g, 'Deilait'], [/\bTurntec\b/g, 'Törntek'], [/\bBriq-S\b/g, 'Brik S'],
  [/Selle Royal/gi, 'Selle Roijal'], [/\bExplora\b/g, 'Explora'], [/\bRelaxed\b/g, 'Rilaxt'], [/\bModerate Wide\b/g, 'Moderat Waid'], [/\bModerate\b/g, 'Moderat'],
  [/\bRiser\b/g, 'Raiser'], [/\bTrekking\b/g, 'Trecking'], [/\bComfort\b/g, 'Komfort'], [/\bStuttgarter\b/g, 'Stuttgarter'],
  [/Speedlifter Twist Pro/gi, 'Spiedlifter Twist Pro'], [/\bSDS\b/g, 'S D S'], [/\bAhead\b/g, 'Ahed'], [/\bOctopus\b/g, 'Oktopus'], [/\bBarracuda\b/g, 'Barrakuda'], [/\bSepia\b/g, 'Sepia'],
  [/\bErgotec\b/g, 'Ergotek'], [/\bKoryak\b/g, 'Koriak'], [/Dropperpost/gi, 'Dropper Post'], [/\bParallelogramm\b/g, 'Parallelogramm'],
  [/\bAir\b/g, 'Är'], [/\bLockout\b/g, 'Lockaut'], [/\bQR\b/g, 'Schnellspanner'], [/\bBig Disc\b/g, 'Big Disk'], [/\bDisc\b/g, 'Disk'],
  [/\bABUS\b/g, 'Abus'], [/\bMIK\b/g, 'M I K'], [/Snap-It/gi, 'Snäp It'], [/\bDeck\b/g, 'Deck'], [/Frontmount/gi, 'Front Maunt'], [/\bKorb Pro\b/g, 'Korb Pro'],
  [/\bNexus\b/g, 'Nexus'], [/\bFreilauf\b/g, 'Freilauf'], [/\bLightweight\b/gi, 'Lait Weit'], [/Happy Size/gi, 'Häppi Seis'], [/\bPremium\b/gi, 'Premium'], [/\bStyle\b/g, 'Stail'],
  [/\bPerformance Upgrade\b/gi, 'Pörformens Apgreid'],
  // Farben
  [/Deep Black/gi, 'Diep Bläck'], [/Night Blue/gi, 'Nait Blu'], [/Poppy Red/gi, 'Poppi Red'], [/Ice Blue/gi, 'Ais Blu'], [/Stone Basalt/gi, 'Stoun Basalt'],
  [/Scarlet Red/gi, 'Skarlet Red'], [/French Lavender/gi, 'Frentsch Lävender'], [/Olive Green/gi, 'Oliw Grien'], [/Emerald Green/gi, 'Emerald Grien'],
  [/Crystal Pearl/gi, 'Kristal Pörl'], [/Petrol Blue/gi, 'Petrol Blu'], [/Pure White/gi, 'Pjur Wait'], [/Eucalyptus Green/gi, 'Eukalüptus Grien'],
  [/Ocean Blue/gi, 'Oschen Blu'], [/Lime Green/gi, 'Laim Grien'], [/Ruby Red/gi, 'Rubi Red'], [/Melon Yellow/gi, 'Melon Jello'], [/ECO Grey/gi, 'Eko Grei'],
  [/Velvet Purple/gi, 'Welwet Pörpel'], [/Sand Beige/gi, 'Sänd Bäsch'], [/Mint Green/gi, 'Mint Grien'], [/Anthracite/gi, 'Anthrazit'],
  [/\bglanz\b/g, 'glänzend'], [/\bmatt\b/g, 'matt'],
  // Modellnamen (Großbuchstaben-Kürzel buchstabieren, PRO/PURE/CLASSIC sprechen)
  [/\bPRO\b/g, 'Pro'], [/\bPURE\b/g, 'Pjur'], [/\bCLASSIC\b/g, 'Klassik'], [/\bLIGHT\b/g, 'Lait'], [/\bCARBON\b/g, 'Karbon'], [/\bCARGO\b/g, 'Kargo'],
  [/\bFS\b/g, 'F S'], [/\bMY26\b/g, 'Modelljahr 2026'], [/\bMY27\b/g, 'Modelljahr 2027'], [/\bLOADY\b/g, 'Loudi'], [/\bE-FOLDY\b/g, 'E Foldi'], [/\bREVO-C\b/g, 'Rewo C'],
  [/\b(\d{3})(CX|PX)\b/g, '$1 $2'], [/\bCX\b/g, 'C X'], [/\bPX\b/g, 'P X'],
  [/\b(AEB|SEB|KEB|CEB|LEB|TEB)\b/g, m => m.split('').join(' ')], [/\bXS\b/g, 'X S'], [/\bXXL\b/g, 'X X L'], [/\bXL\b/g, 'X L'],
  [/\bABS\b/g, 'A B S'], [/\bGPS\b/g, 'G P S'], [/\bUSB\b/g, 'U S B'],
  // Einheiten & Zahlen
  [/(\d)\.(\d{3})\b/g, '$1$2'], // 6.677 -> 6677
  [/(\d+),(\d+)/g, '$1 Komma $2'],
  [/(\d+)\s*€/g, '$1 Euro'], [/€/g, 'Euro'],
  [/(\d+)\s*Nm\b/g, '$1 Newtonmeter'], [/\bNm\b/g, 'Newtonmeter'],
  [/(\d+)\s*Wh\b/g, '$1 Wattstunden'], [/\bWh\b/g, 'Wattstunden'],
  [/(\d+)\s*Lux\b/gi, '$1 Lux'], [/(\d+)\s*mm\b/g, '$1 Millimeter'], [/(\d+)\s*cm\b/g, '$1 Zentimeter'], [/(\d+)\s*kg\b/g, '$1 Kilo'],
  [/(\d+)\s*A\b/g, '$1 Ampere'], [/(\d+)\s*km\/h/g, '$1 Kilometer pro Stunde'], [/(\d+)\s*%/g, '$1 Prozent'],
  [/\b\d{2}-\d{3}\b/g, ''], // ETRTO-Reifengröße nicht vorlesen
  [/\((\d+(?: Komma \d+)?)"\)/g, '($1 Zoll)'], [/(\d+)"/g, '$1 Zoll'],
  [/(\d+)\s*\/\s*(\d+)/g, '$1 zu $2'],
  [/\s*·\s*/g, ', '], [/\s*–\s*/g, ', '], [/&/g, ' und '], [/\+/g, ' plus '],
  [/\s*\(\s*/g, ', '], [/\)/g, ''], [/,\s*,/g, ','], [/\s{2,}/g, ' ']
];

// Google Chirp 3 HD spricht englische Markennamen selbst korrekt – hier nur Kürzel, Einheiten und Zahlen aufbereiten.
const LEX_GOOGLE = [
  [/\((\d),(\d{2})\s*-\s*(\d),(\d{2})\s*m\)/g, 'für $1 Meter $2 bis $3 Meter $4'], [/\b(Low|High|Mid)\s*·\s*/g, '$1, Größe '],
  [/(\d+)\s*\/\s*(\d+)\s*Lux Fernlicht/gi, '$1 Lux, Fernlicht $2 Lux'], [/\bmax\.\s*/gi, 'maximal '], [/AUTOMATiQ/g, 'Automatiq'],
  [/Velo de Ville|VELO DE VILLE|\bVDV\b/g, 'Velo de Ville'], [/\bVELOMATE\b/g, 'Velomate'], [/\bVELOWALLET\b/g, 'Velowallet'], [/\bABUS\b/g, 'Abus'],
  [/\bPRO\b/g, 'Pro'], [/\bPURE\b/g, 'Pure'], [/\bCLASSIC\b/g, 'Classic'], [/\bLIGHT\b/g, 'Light'], [/\bCARBON\b/g, 'Carbon'], [/\bCARGO\b/g, 'Cargo'], [/\bLOADY\b/g, 'Loady'], [/\bE-FOLDY\b/g, 'E-Foldy'],
  [/\bMY(\d{2})\b/g, 'Modelljahr 20$1'], [/\b(\d{3})(CX|PX|SX)\b/g, '$1 $2'], [/\b(CX|PX|SX|CDX|TR|SR|ST|NCX|NRX|MT|DSP|SDS|MIK|GPS|ABS|USB|ECO|XS|XL|XXL|S|M|L)(\d*)\b/g, (m, a, d) => a.split('').join('-') + (d ? ' ' + d : '')],
  [/\b(AEB|SEB|KEB|CEB|LEB|TEB|FEB)\b/g, m => m.split('').join('-')],
  [/\bDi2\b/g, 'D-i-2'], [/\bE14\b/g, 'E 14'], [/\bM99\b/g, 'M 99'], [/\bQR\b/g, 'Schnellspanner'], [/Busch\s*&\s*Müller/gi, 'Busch und Müller'], [/\bby\.Schulz\b/gi, 'by Schulz'],
  [/(\d)\.(\d{3})\b/g, '$1$2'], [/(\d+)\s*€/g, '$1 Euro'], [/(\d+)\s*Nm\b/g, '$1 Newtonmeter'], [/(\d+)\s*Wh\b/g, '$1 Wattstunden'], [/(\d+)\s*mm\b/g, '$1 Millimeter'], [/(\d+)\s*cm\b/g, '$1 Zentimeter'],
  [/(\d+)\s*kg\b/g, '$1 Kilogramm'], [/(\d+)\s*A\b/g, '$1 Ampere'], [/(\d+)\s*km\/h/g, '$1 Kilometer pro Stunde'], [/\b\d{2}-\d{3}\b/g, ''], [/\(?(\d+(?:,\d)?)"\)?/g, '$1 Zoll'],
  [/\s*·\s*/g, ', '], [/\s*\(\s*/g, ', '], [/\)/g, ''], [/&/g, ' und '], [/,\s*,/g, ','], [/\s{2,}/g, ' ']
];

// Gemini 3.8 TTS: wie Google, dazu „Velocenter“ mit S (Tiry 04.12.2026: Schreibweise „Velo-Sennter“ klingt richtig)
const LEX_GEMINI = [[/Velo-?Center|VELOCENTER|Velocenter/g, 'Velo-Sennter'], ...LEX_GOOGLE];

let eigen = [];
function eigenesLexikon(liste) { eigen = (liste || []).map(([a, b]) => [new RegExp(a, 'g'), b]); }

function sprechtext(t, modus) {
  let s = String(t || '');
  for (const [re, ers] of eigen) s = s.replace(re, ers);
  for (const [re, ers] of (modus === 'gemini' ? LEX_GEMINI : modus === 'google' ? LEX_GOOGLE : LEX)) s = s.replace(re, ers);
  return s.replace(/\s+([,.!?])/g, '$1').trim();
}

module.exports = { sprechtext, eigenesLexikon, LEX };
