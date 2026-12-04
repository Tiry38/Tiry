'use strict';
// Macht aus der ausgelesenen Konfiguration das Drehbuch: Reiter, Klicks, Texte, Zoom-Punkte, Sprechertexte.
// Fakten kommen ausschließlich aus dem Konfigurator (Namen, Preise, VDV-Beschreibungen). Nichts wird erfunden.

const REITER = {
  BASIS: { head: 'Das Fundament.', warum: 'Hier entscheidest du, wie weit, wie entspannt und wie wartungsarm du fährst.' },
  STYLE: { head: 'Farbe als Haltung.', warum: 'Farbe und Oberfläche machen das Rad zu deinem.' },
  AUSSTATTUNGSPAKETE: { head: 'Gebündelt gedacht.', short: 'PAKETE', warum: 'Ein Paket tauscht mehrere Teile auf einmal.' },
  ERGONOMIE: { head: 'Auf dich gebaut.', warum: 'Die richtige Haltung entlastet Hände, Rücken und Gesäß.' },
  KOMFORT: { head: 'Jeder Meter weicher.', warum: 'Federung und Reifen schlucken Unebenheiten, bevor du sie spürst.' },
  SICHERHEIT: { head: 'Sehen. Bremsen. Schützen.', warum: 'Bremsen, Licht und Diebstahlschutz geben dir Sicherheit.' },
  'ZUBEHÖR': { head: 'Bereit für mehr.', warum: 'Zubehör macht das Rad passend für deinen Alltag.' },
  ANTRIEB: { head: 'Die Kraft.', warum: 'Motor und Antrieb bestimmen, wie dein Rad dich unterstützt.' },
  AUSSTATTUNG: { head: 'Bis ins Detail.', warum: 'Die Ausstattung macht dein Rad komplett.' }
};
const MOTOR_ZWECK = [
  [/Active Line Plus/i, 'Leise Kraft für Stadt und Tour'], [/Active Line/i, 'Sanfte Unterstützung für die Stadt'],
  [/Performance Line CX/i, 'Maximale Kraft für Berge und Gepäck'], [/Performance Line PX/i, 'Sportlich kräftig für Hügel und Pendelwege'],
  [/Performance Line SX/i, 'Leicht und sportlich'], [/Performance Line/i, 'Harmonischer Schub für jeden Tag'], [/Cargo Line/i, 'Kraft für Lasten und Kinder'],
  [/./, 'Unterstützung für deine Wege']
];
// Wo am Rad sitzt ein Bauteil? Schlüsselwörter der Konfigurator-Bildebenen je Optionsgruppe
// Marker-Position je Bauteil, relativ zum SICHTBAREN Bereich der VDV-Ebene (tx/ty/tw/th aus der Auslese)
const EBENEN = {
  AKKU: { ebene: /^R_.*_F_/, alt: /^R_/, rel: [0.7, 0.55] }, DISPLAY: { ebene: /^lenker_/, rel: [0.42, 0.45] }, SCHALTUNG: { ebene: /kettenschaltung|nabe|enviolo|rohloff|schaltung/, alt: /scheibenbremse/, rel: [0.5, 0.5] },
  ANTRIEB: { ebene: /kette_unten|riemen|belt_unten/, rel: [0.5, 0.5] }, RAHMEN: { ebene: /^R_.*_F_/, alt: /^R_/, rel: [0.5, 0.75] }, RAHMENFARBE: { ebene: /^R_.*_F_/, alt: /^R_/, rel: [0.8, 0.33] },
  VORBAU: { ebene: /^vorbau_(?!art)/, rel: [0.5, 0.5] }, LENKER: { ebene: /^lenker_/, rel: [0.75, 0.4] }, SATTEL: { ebene: /^sattel_/, rel: [0.5, 0.5] },
  'SATTELSTÜTZE': { ebene: /sattelstuetze/, rel: [0.5, 0.45] }, GABEL: { ebene: /^gabel_/, rel: [0.55, 0.45] }, BEREIFUNG: { ebene: /bereifung_/, nr: 1, rel: [0.9, 0.5] },
  BREMSEN: { ebene: /scheibenbremse/, nr: 1, rel: [0.5, 0.5] }, SCHEINWERFER: { ebene: /scheinwerfer_/, rel: [0.65, 0.2] }, 'GEPÄCKTRÄGER': { ebene: /gepaecktraeger/, rel: [0.55, 0.12] },
  RAHMENSCHLOSS: { ebene: /schloss|abus/, rel: [0.5, 0.5] }, 'FRONTZUBEHÖR': { ebene: /front|korb|deck/, rel: [0.5, 0.5] }, SCHUTZBLECHE: { ebene: /schutzblech/, rel: [0.5, 0.4] }
};

const kurz = (s, n) => { s = String(s || '').trim(); if (s.length <= n) return s; const c = s.slice(0, n); const i = c.lastIndexOf(' '); return c.slice(0, i > n * 0.6 ? i : n).replace(/[,;:.\s]+$/, '') + ' …'; };
const titelKurz = t => String(t).replace(/\s*\(.*$/, '').replace(/,.*$/, '').trim();
const gross1 = s => s.charAt(0) + s.slice(1).toLowerCase();
const KATEGORIE = { 'GPS TRACKING': 'GPS-Tracking', 'SATTELSTÜTZE': 'Sattelstütze', 'FRONTZUBEHÖR': 'Frontzubehör', 'HECKZUBEHÖR': 'Heckzubehör', 'LADEGERÄT': 'Ladegerät' };
const katName = q => KATEGORIE[(q.n || '').toUpperCase()] || gross1(q.name || q.n).replace(/\bGps\b/g, 'GPS');

// Rohnamen aus dem Konfigurator in sprechbare, natürliche Sätze bringen
function teilName(qn, t) {
  let x = String(t || '');
  if (/^RAHMEN$/.test(qn)) { const m = x.match(/^(Low|Mid|High|Trapez|Diamant|Wave|Tief\w*)?\s*·?\s*(XXL|XL|XS|S|M|L)?\s*\((\d+)\s*cm\)\s*·?\s*\((\d),(\d{2})\s*-\s*(\d),(\d{2})\s*m\)/i);
    if (m) return `${m[1] ? m[1] + '-Rahmen' : 'Rahmen'}${m[2] ? ' in Größe ' + m[2] : ''}, ${m[3]} Zentimeter – passend für ${m[4]} Meter ${m[5]} bis ${m[6]} Meter ${m[7]} Körpergröße`; }
  if (/^(GABEL|RAHMENSCHLOSS)$/.test(qn)) x = x.split(',')[0];
  x = x.replace(/\s*\b\d{2}-\d{3}\b\s*\(?\s*(\d{2}(?:[.,]\d)?)\s*"?\)?/, ' in $1 Zoll').replace(/\s*\b\d{2}-\d{3}\b/, '');
  x = x.replace(/\bby\.\s*Schulz\b/gi, 'by Schulz').replace(/\(gleichschließend\)/i, 'gleichschließend').replace(/\s*\/\s*/g, ' und ').replace(/\s{2,}/g, ' ').trim();
  return x;
}
function textGlatt(t) { return String(t || '').replace(/\bby\.\s*schulz/gi, 'by Schulz').replace(/\bG\.[\s\u00a0]+(\d)/g, 'G.$1').replace(/zum stehen/g, 'zum Stehen').replace(/[ \t]{2,}/g, ' ').trim(); }

// Wissen für Teile, zu denen VELO DE VILLE keinen Beschreibungstext liefert (nur gesicherte, allgemeine Technik)
const WISSEN = [
  [/AUTOMATiQ/i, 'Die Nabe schaltet stufenlos und vollautomatisch: Du trittst einfach, die Übersetzung passt sich von selbst an.'],
  [/enviolo/i, 'Stufenlose Nabenschaltung: kein Gangsprung, schaltbar auch im Stand.'],
  [/Nexus|Alfine|Nabenschaltung/i, 'Nabenschaltung: Die Gänge liegen geschützt in der Hinterradnabe und lassen sich auch im Stand schalten.'],
  [/Deore|CUES|Alivio|Acera|XT\b|SLX|Kettenschaltung/i, 'Kettenschaltung mit großer Bandbreite – leicht am Berg, schnell in der Ebene.'],
  [/Riemen|Belt|Gates/i, 'Der Riemen läuft sauber, leise und ohne Öl.'],
  [/Suntour.*Air|Air.*Lockout/i, 'Luftgefederte Gabel: Sie schluckt Stöße und lässt sich über den Luftdruck auf dein Gewicht abstimmen.'],
  [/Suntour|Federgabel/i, 'Die Federgabel dämpft Schlaglöcher und Unebenheiten, bevor sie Hände und Arme erreichen.'],
  [/Starr/i, 'Starrgabel: leicht und wartungsarm.']
];
const WISSEN_Q = {
  RAHMEN: '',
  RAHMENSCHLOSS: 'Das Schloss sitzt fest am Rahmen und sichert das Hinterrad mit einem Handgriff.',
  RAHMENFARBE: '', DEKOR: ''
};
function wissen(qn, t) {
  let w = WISSEN_Q[qn]; if (w === undefined) { const f = WISSEN.find(([re]) => re.test(t)); w = f ? f[1] : ''; }
  if (qn === 'RAHMENSCHLOSS' && /gleichschließend/i.test(t)) w += ' Gleichschließend heißt: ein Schlüssel für Schloss und Akku.';
  if (qn === 'RAHMEN' && /^(Low|Tief|Wave)/i.test(t)) w = 'Der tiefe Einstieg macht das Auf- und Absteigen besonders leicht – auch mit Gepäck.';
  if (qn === 'GABEL') { const fw = t.match(/(\d{2,3})\s*mm/); if (fw) w += ` ${fw[1]} Millimeter Federweg.`; if (/Lockout/i.test(t)) w += ' Mit dem Lockout stellst du die Federung auf glatter Straße fest.'; }
  return w.trim();
}
function saetze(text, max) {
  const zeilen = String(text || '').split('\n').map(z => z.trim()).filter(z => z && !/^(Previous|Next|Zurück|Weiter|×|Schließen)$/i.test(z));
  if (zeilen.length) zeilen.shift(); // erste Zeile = Titel
  const t = zeilen.join(' ').replace(/\s+/g, ' ').trim(); if (!t) return '';
  const s = t.match(/[^.!?]+[.!?]+/g) || [t]; let out = '';
  for (const x of s) { if ((out + x).length > max && out) break; out += x.trim() + ' '; }
  return out.trim();
}

function markerAus(boxen0, vorher, q) {
  const boxen = (boxen0 || []).map(b => b.tw !== undefined ? { ...b, rx: b.x, x: b.tx, y: b.ty, w: b.tw, h: b.th } : b);
  // 1) Bildebene, die sich durch diesen Klick geändert hat
  const alt = new Set((vorher || []).map(b => b.src + Math.round(b.x * 100)));
  const neu = (boxen || []).filter(b => !alt.has(b.src + Math.round((b.rx !== undefined ? b.rx : b.x) * 100)) && !/schatten|placeholder|trans\.png/.test(b.src));
  const e = EBENEN[q];
  let kand = neu.filter(b => !/^R_/.test(b.src) || q === 'RAHMEN' || q === 'RAHMENFARBE');
  if (e) kand = neu.filter(b => e.ebene.test(b.src)); // nur passende Ebenen, sonst unten gezielt suchen
  if (!kand.length && e) { let alle = (boxen || []).filter(b => e.ebene.test(b.src)); if (!alle.length && e.alt) alle = (boxen || []).filter(b => e.alt.test(b.src)); if (alle.length) kand = [alle[Math.min(e.nr || 0, alle.length - 1)]]; }
  if (!kand.length) return null;
  const b = kand.length > 1 && e && e.nr ? kand[Math.min(e.nr, kand.length - 1)] : kand.reduce((a, c) => (c.w * c.h < a.w * a.h ? c : a));
  const rel = e ? e.rel : [0.5, 0.5];
  return { mk: [b.x + b.w * rel[0], b.y + b.h * rel[1]], gr: Math.max(b.w, b.h * 0.62) };
}

function baue(konf) {
  const kunde = konf.kunde; const fam = konf.familie;
  const jahr = (konf.produktUrl.match(/\/0?(\d{2})\d?-/) || [])[1]; const modelljahr = jahr ? '20' + jahr : '';
  const famName = fam.name || konf.modell;
  const sprecher = []; // { anker, text }
  const schrittVon = q => konf.schritte.find(s => s.q === q);

  const lauf = { img: 0, preis: konf.start.preis }; // aktueller Stand beim Durchgehen der Konfiguration
  // Reiter aus der Kundenseite (Reihenfolge wie im Konfigurator)
  const tabs = kunde.gruppen.filter(g => g.q.length).map(g => {
    const kb = REITER[g.id] || { head: gross1(g.id) + '.', warum: '' };
    const qs = g.q.map(q => {
      const basisQ = (() => { for (const bg of konf.start.seite.gruppen) for (const bq of bg.q) if (bq.n === q.n) return bq; return null; })();
      const startTitel = basisQ && basisQ.a >= 0 ? basisQ.o[basisQ.a].t : null;
      const a = Math.max(0, q.o.findIndex(o => o.t === startTitel));
      if (q.pk) return { n: q.n, pk: q.o[0] ? q.o[0].p : '', d: kurz(saetze(q.o[0] && q.o[0].text, 90) || '', 70), o: [[q.o[0] ? q.o[0].t : q.n, q.o[0] ? q.o[0].p : '', 'g']], a: 0 };
      return { n: q.n, o: q.o.map(o => [o.t, o.p || 'inkl.', o.v]), a, appear: basisQ ? null : '?' };
    });
    const clicks = [];
    for (const q of g.q) {
      const st = konf.schritte.filter(s => s.q === q.n);
      const gewaehlt = q.pk ? (q.o[0] && q.o[0].aktiv ? [q.o[0]] : []) : [q.o[q.a], ...(q.extra || []).map(i => q.o[i])].filter(Boolean);
      for (const o of gewaehlt) {
        if (/^ohne$/i.test(o.t)) continue; // nichts verbaut
        const s = st.find(x => x.titel === o.t);
        if (s) { lauf.img = s.img; lauf.preis = s.preis; }
        const img = lauf.img; const oi = q.pk ? 0 : q.o.findIndex(x => x.t === o.t); if (oi < 0) continue;
        const vor = s && konf.renders[img - 1] ? konf.renders[img - 1].boxen : null;
        const df = s && s.img === img ? konf.renders[img].diff : null; // sichtbare Änderung durch genau diesen Schritt
        const m = df && !/^(RAHMENFARBE|DEKOR|RAHMEN)$/.test(q.n) ? { mk: [df.u, df.v], gr: df.gr } : markerAus(konf.renders[img].boxen, vor, q.n);
        const text = textGlatt((s && s.text) || o.text || '') || (wissen(q.n, o.t) ? o.t + '\n' + wissen(q.n, o.t) : '');
        const vdv = textGlatt(saetze(text, 260));
        const serie = !s;
        clicks.push({ q: q.n, o: oi, img, price: lauf.preis, mk: m ? m.mk : undefined, zoom: m ? Math.max(1.35, Math.min(2.5, 0.32 / Math.max(0.05, m.gr))) : 1,
          cap: kurz(titelKurz(o.t), 34), capS: kurz(saetze(text, 120) || (serie ? 'Serienausstattung' : o.t), 78), event: /SCHEINWERFER|LICHT/.test(q.n) && m && s ? 'beam' : undefined, pk: q.pk, serie });
        sprecher.push({ anker: { typ: 'cap', q: q.n }, text: `${katName(q)}: ${teilName(q.n, o.t)}${serie && !q.pk ? ', serienmäßig' : ''}. ${vdv}`.trim() });
      }
    }
    // Abhängige Fragen: erscheinen nach dem Klick, der sie freischaltet
    qs.forEach((qq, i) => { if (qq.appear === '?') { const vorher = g.q.slice(0, i).map(x => x.n).reverse().find(n => clicks.some(c => c.q === n)); qq.appear = vorher || null; } });
    const was = g.q.map(q => katName(q)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 6).join(' · ');
    const text = kb.warum || '';
    sprecher.push({ anker: { typ: 'head', id: g.id }, text: `${kb.head.replace(/\.$/, '')}. ${text}` });
    return { id: g.id, short: kb.short, head: kb.head, was, warum: text, q: qs, clicks };
  });

  // Motoren
  const motoren = fam.motoren.map(m => ({ model: m.modell, motor: String(m.motor || '').replace(/^Bosch\s+/, '').replace(/\s*\(.*\)/, ''), nm: m.nm || 0, price: m.preis, use: (MOTOR_ZWECK.find(([r]) => r.test(m.motor)) || [0, ''])[1] }));
  const meinMotor = motoren.find(m => m.model === konf.modell) || motoren[motoren.length - 1];
  // Neuer Bosch Performance Line CX: 85–120 Nm einstellbar (Händler-Hinweis Tiry: 85 Nm reichen völlig, 120 Nm erhöhen den Verschleiß massiv)
  if (meinMotor && /Performance Line CX/i.test(meinMotor.motor) && meinMotor.nm >= 100) {
    meinMotor.nmVon = 85; meinMotor.use = '85 Nm reichen völlig aus · 120 Nm erhöhen den Verschleiß massiv · einstellbar in der Bosch Flow App';
  }
  const nmText = mm => mm.nmVon ? `${mm.nmVon}–${mm.nm}` : String(mm.nm);
  const anz = ['Ein', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'][motoren.length - 1] || String(motoren.length);

  // Übersicht der Modellreihe
  const overview = (fam.nachbarn || []).slice(0, 5).map(c => { const t = c.text || '';
    const f = re => (t.match(re) || [])[0] || ''; return { n: c.n, s: [f(/ab [\d.]+ €/), f(/bis zu \d+ Nm|\d+ Nm/), f(/bis zu \d+ Wh|\d+ Wh/), f(/\b(XS|S|M|L|XL|XXL)\s*-\s*(XS|S|M|L|XL|XXL)\b|universell/)] }; });

  // Zusammenfassung
  const wahl = qn => { for (const g of kunde.gruppen) for (const q of g.q) if (q.n === qn && q.a >= 0) return q.o[q.a].t; return null; };
  const sum = [['Motor', meinMotor ? `${nmText(meinMotor)} Nm` : null], ['Akku', (wahl('AKKU') || '').match(/\d+\s*Wh/)?.[0]], ['Schaltung', wahl('SCHALTUNG') && titelKurz(wahl('SCHALTUNG'))],
    ['Display', wahl('DISPLAY') && titelKurz(wahl('DISPLAY')).replace(/^Bosch\s+/, '')], ['Licht', (wahl('SCHEINWERFER') || '').match(/\d+(\/\d+)?\s*Lux[^)]*/)?.[0]], ['Farbe', wahl('RAHMENFARBE')]]
    .filter(([, v]) => v).slice(0, 6);
  const preis = konf.kundenPreis || konf.ende.preis;
  const euro = n => n.toLocaleString('de-DE') + ' €';

  sprecher.unshift(
    { anker: { typ: 'intro' }, text: `Hallo! Das ist dein ${famName}${modelljahr ? ', Modelljahr ' + modelljahr : ''}. Genau so, wie du es konfiguriert hast.` },
    { anker: { typ: 'model' }, text: `${fam.kat ? 'Aus der Reihe ' + fam.kat + ': ' : ''}das ${famName}.` },
    { anker: { typ: 'motor' }, text: meinMotor.nmVon ? `Dein Antrieb: der neue Bosch ${meinMotor.motor} mit ${meinMotor.nmVon} bis ${meinMotor.nm} Newtonmeter. Unser Tipp aus der Werkstatt: ${meinMotor.nmVon} Newtonmeter reichen völlig aus. ${meinMotor.nm} Newtonmeter erhöhen den Verschleiß massiv. Das stellst du selbst in deiner Bosch Flow App ein.` : `Dein Antrieb: der Bosch ${meinMotor.motor} mit ${meinMotor.nm} Newtonmeter.${meinMotor.use ? ' ' + meinMotor.use + '.' : ''}` }
  );
  sprecher.push(
    { anker: { typ: 'summary' }, text: `Das ist dein ${konf.modell}. ${sum.slice(0, 3).map(([k, v]) => k + ' ' + v).join(', ')}. Laut Konfiguration ${euro(preis)}.` },
    { anker: { typ: 'outro' }, text: 'Wir freuen uns auf die Übergabe. Dein Velocenter Hessert in Wörth.' }
  );

  return {
    film: {
      modell: konf.modell, familie: famName, kat: fam.kat || '', modelljahr, veloId: konf.veloId,
      motors: [meinMotor], meinMotor: meinMotor.model, /* nur der Motor des Kunden */ overview, tabs, summary: sum.map(x => x[1]), summaryLabels: sum.map(x => x[0]),
      startPreis: konf.start.preis, finalPrice: preis, finalKg: konf.kundenKg || konf.ende.kg, bilder: konf.renders.length,
      texte: { motorHead: `Dein Motor. ${nmText(meinMotor)} Nm.`, motorTag: `Antrieb · Bosch ${meinMotor.motor}`,
        modelHead: `${fam.kat || famName}. Für dich gebaut.`, modelTag: `Modell · ${famName}${modelljahr ? ' MY' + modelljahr : ''}` }
    },
    sprecher
  };
}

module.exports = { baue, saetze };
