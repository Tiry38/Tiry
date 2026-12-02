'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { sprechtext } = require('../src/aussprache');
const { istVeloId, preisZahl } = require('../src/auslese');
const { baue, saetze } = require('../src/drehbuch');
const fs = require('fs'); const path = require('path');

test('Velo-ID erkennen', () => {
  assert.ok(istVeloId('V27-ID-01821436')); assert.ok(istVeloId(' v27-id-01821436 '));
  assert.ok(!istVeloId('V27-01821436')); assert.ok(!istVeloId('')); assert.ok(!istVeloId('<script>'));
});
test('Preise lesen', () => { assert.strictEqual(preisZahl('6.677 €'), 6677); assert.strictEqual(preisZahl('inkl.'), null); });
test('Aussprache: Marken, Einheiten, Modell', () => {
  const s = sprechtext('Das AEB 990CX PRO mit 120 Nm, 800 Wh, Bosch Kiox 500, Enviolo TR AUTOMATiQ, Gates CDX. Preis: 6.677 €.');
  for (const w of ['A E B', '990 C X Pro', 'Newtonmeter', 'Wattstunden', 'Ki Ox', 'Enwiolo', 'Automatik', 'Geits C D X', '6677 Euro']) assert.ok(s.includes(w), w + ' fehlt in: ' + s);
  assert.ok(!/PRO|AUTOMATiQ|€/.test(s));
  assert.ok(!/622/.test(sprechtext('Schwalbe Marathon E Plus 50-622 (28")')));
});
test('VDV-Beschreibung: Titelzeile weg, Sätze begrenzt', () => {
  const t = saetze('Bosch Kiox 500\nPrevious\nNext\nBeim Kiox 500 liegt der Fokus auf Ablesbarkeit. Es ist größer. Noch ein Satz der lang ist und abgeschnitten wird.', 60);
  assert.ok(t.startsWith('Beim Kiox 500')); assert.ok(t.length <= 80); assert.ok(!/Previous|Next/.test(t));
});
const fx = path.join(__dirname, 'fixture-konf.json');
test('Drehbuch aus Konfiguration', { skip: !fs.existsSync(fx) }, () => {
  const konf = JSON.parse(fs.readFileSync(fx, 'utf8'));
  const { film, sprecher } = baue(konf);
  assert.strictEqual(film.finalPrice, konf.kundenPreis);
  const klicks = film.tabs.reduce((a, t) => a + t.clicks.length, 0); assert.ok(klicks >= konf.schritte.length);
  // jedes verbaute Teil der Kundenkonfiguration kommt vor (außer "ohne")
  let teile = 0; for (const g of konf.kunde.gruppen) for (const q of g.q) { const o = q.o[q.a]; if (o && !/^ohne$/i.test(o.t)) teile++; }
  assert.strictEqual(klicks, teile, 'jedes Bauteil muss gezeigt werden');
  assert.ok(film.tabs.every(t => t.q.length > 0), 'keine leeren Reiter');
  assert.ok(sprecher.every(s => s.text && s.text.length < 400));
  for (const t of film.tabs) for (const c of t.clicks) { assert.ok(c.img >= 1 && c.img < konf.renders.length); if (c.mk) assert.ok(c.mk[0] > 0 && c.mk[0] < 1 && c.mk[1] > -0.2 && c.mk[1] < 1.1); }
});
test('Sprechertext: jedes Teil natürlich benannt und erklärt', { skip: !fs.existsSync(fx) }, () => {
  const { sprecher } = baue(JSON.parse(fs.readFileSync(fx, 'utf8')));
  const cap = k => sprecher.find(s => s.anker.typ === 'cap' && s.anker.q === k).text;
  assert.match(cap('SCHALTUNG'), /stufenlos und vollautomatisch/);
  assert.match(cap('RAHMEN'), /Low-Rahmen in Größe L, 53 Zentimeter – passend für 1 Meter 70 bis 1 Meter 85/);
  assert.match(cap('GABEL'), /^Gabel: SR Suntour NRX32 Air\. Luftgefederte/); assert.match(cap('GABEL'), /75 Millimeter Federweg/);
  assert.match(cap('RAHMENSCHLOSS'), /^Rahmenschloss: ABUS 4750 XL\. /);
  assert.match(cap('BEREIFUNG'), /Schwalbe Marathon E Plus in 28 Zoll\./);
  assert.match(cap('GPS TRACKING'), /^GPS-Tracking: /);
  assert.ok(!/G\. 2|by\.\s*Schulz|\(\d+$/.test(sprecher.map(s => s.text).join(' ')));
  // jedes Teil außer Farbe/Dekor hat eine Erklärung nach dem Namen
  for (const s of sprecher.filter(s => s.anker.typ === 'cap' && !/RAHMENFARBE|DEKOR/.test(s.anker.q))) assert.ok(s.text.split('. ').length >= 2, 'ohne Erklärung: ' + s.text);
});
test('Aussprache Studio-Stimme: Markennamen bleiben, Kürzel/Einheiten ausgeschrieben', () => {
  const g = t => sprechtext(t, 'google');
  assert.strictEqual(g('Das AEB 990CX PRO. Akku: Bosch PowerTube 800 Wh. Preis: 6.677 €.'), 'Das A-E-B 990 C-X Pro. Akku: Bosch PowerTube 800 Wattstunden. Preis: 6677 Euro.');
  assert.strictEqual(g('Motor Bosch Performance Line CX (max. 120 Nm)'), 'Motor Bosch Performance Line C-X, maximal 120 Newtonmeter');
  assert.strictEqual(g('Ladegerät: Bosch 4A'), 'Ladegerät: Bosch 4 Ampere');
  assert.match(g('Scheinwerfer: Supernova M99 Pro 2 (130/450 Lux Fernlicht)'), /130 Lux, Fernlicht 450 Lux/);
});
test('Aussprache Studio-Stimme: ST nicht als Sankt', () => { assert.match(sprechtext('by Schulz G.2 ST Parallelogramm', 'google'), /S-T Parallelogramm/); });
test('Motor: nur der Motor des Kunden, keine Aufzählung', { skip: !fs.existsSync(fx) }, () => {
  const { film, sprecher } = baue(JSON.parse(fs.readFileSync(fx, 'utf8')));
  assert.strictEqual(film.motors.length, 1); assert.strictEqual(film.motors[0].model, film.meinMotor);
  const t = sprecher.filter(s => ['model', 'motor'].includes(s.anker.typ)).map(s => s.text).join(' ');
  assert.ok(!/Motoren|zur Wahl|vier|Vier/.test(t), t); assert.match(t, /Dein Antrieb: der (neue )?Bosch .+ Newtonmeter/);
  const mm = film.motors[0];
  if (/Performance Line CX/.test(mm.motor) && mm.nm >= 100) { assert.strictEqual(mm.nmVon, 85); assert.match(t, /85 bis 120 Newtonmeter\. .*85 Newtonmeter reichen völlig aus\. 120 Newtonmeter erhöhen den Verschleiß massiv\. .*Flow App/); assert.match(film.texte.motorHead, /85–120 Nm/); }
});
test('Aussprache: VDV als Velo de Ville', () => { assert.strictEqual(sprechtext('Dein VDV', 'google'), 'Dein Velo de Ville'); assert.match(sprechtext('Dein VDV', 'offline'), /Welo de Will/); });
test('Displays: jedes Bosch-Display hat ein echtes Foto', () => {
  const { finde } = require('../src/displays');
  for (const n of ['Bosch Intuvia 200', 'Bosch Intuvia 100', 'Bosch Purion 200', 'Zusatzoption Bosch Purion 200', 'Bosch Purion 400', 'Bosch Kiox 300', 'Bosch Kiox 400C', 'Bosch Kiox 500', 'Bosch Smartphone Grip', 'Bosch SmartphoneGrip', 'Bosch Nyon', 'Bosch LED Remote', 'Bosch Mini Remote', 'Bosch System Controller'])
    assert.ok(finde(n), 'kein Foto für ' + n);
  assert.strictEqual(finde('Bosch Kiox 500').id, 'kiox500'); assert.strictEqual(finde('Bosch Purion 200').id, 'purion200');
});
