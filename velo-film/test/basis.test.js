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
