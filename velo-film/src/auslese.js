'use strict';
// Liest eine Kundenkonfiguration über die Velo-ID aus dem VELO DE VILLE Konfigurator.
// Läuft mit jedem "Treiber" (Electron oder Playwright): driver.neueSitzung() -> { geheZu(url), werte(fnText, arg), klickeText(text), url(), schliessen() }
// Ergebnis: Modell, Motorfamilie, Reiter/Optionsgruppen, Kundenwahl, Klickfolge mit Renderings, Bauteil-Boxen und Preisen.

const BASIS = 'https://konfigurator.velo-de-ville.com';

// ---------- Funktionen, die in der Seite laufen (als Text übergeben) ----------
const PAGE_LESEN = `(() => {
  const txt = e => (e ? e.innerText.replace(/\\s+/g, ' ').trim() : '');
  const gruppen = []; let g = null;
  document.querySelectorAll('.question-group-parent, .question_container').forEach(el => {
    if (el.classList.contains('question-group-parent')) { g = { id: txt(el).toUpperCase(), q: [] }; gruppen.push(g); return; }
    if (!g) return;
    const n = txt(el.querySelector('.btn-accordion-name'));
    const opts = [...el.querySelectorAll('.answer-card-outer')].map(a => {
      const info = a.querySelector('.ajax-modal-load');
      return { t: a.getAttribute('title') || txt(a.querySelector('.answer-card-name')), p: txt(a.querySelector('.answer-card-price')) || 'inkl.',
        v: /yellow/.test(a.querySelector('.availability-indicator')?.className || '') ? 'y' : 'g', url: a.getAttribute('data-url'),
        info: info ? info.getAttribute('data-url') : null, aktiv: / active( |$)/.test(' ' + a.className + ' ') };
    });
    const pk = /PAKET/.test(g.id);
    const haupt = opts.findIndex(o => o.aktiv && !/^Zusatzoption/i.test(o.t));
    g.q.push({ n: n.toUpperCase(), name: n, pk, o: opts, a: haupt, extra: opts.map((o, i) => (o.aktiv && /^Zusatzoption/i.test(o.t)) ? i : -1).filter(i => i >= 0) });
  });
  const k = document.querySelector('.weight-warning')?.parentElement;
  return { titel: txt(document.querySelector('h1, h2')), motorText: txt(document.querySelector('h1 + *, h2 + *')),
    preis: txt(document.querySelector('.text-price')), kg: k ? txt(k).replace(/Abweichung.*/, '').trim() : '', url: location.href, gruppen };
})()`;

const RENDER = `(() => { const st = window.Konva && Konva.stages[0]; if (!st) return null;
  // sichtbarer (nicht durchsichtiger) Bereich jeder Ebene – VDV-Ebenen haben viel leeren Rand
  const dicht = window.__vfDicht || (window.__vfDicht = {});
  const eng = im => { const k = im.src; if (dicht[k] !== undefined) return dicht[k]; let r = null;
    try { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
      let l = c.width, t = c.height, rr = -1, b = -1; for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 24) { if (xx < l) l = xx; if (xx > rr) rr = xx; if (y < t) t = y; if (y > b) b = y; }
      if (rr >= 0) r = { l: l / c.width, t: t / c.height, r: (rr + 1) / c.width, b: (b + 1) / c.height }; } catch (_) {}
    return (dicht[k] = r); };
  const boxen = []; st.find('Image').forEach(n => { const im = n.image(); if (!n.isVisible() || !im) return; const bb = n.getClientRect();
    if (bb.width < 3 || bb.x < -500) return; const e = im.naturalWidth ? eng(im) : null;
    const box = { src: (im.src || '').split('/').pop(), x: bb.x / st.width(), y: bb.y / st.height(), w: bb.width / st.width(), h: bb.height / st.height() };
    if (e) { box.tx = (bb.x + e.l * bb.width) / st.width(); box.ty = (bb.y + e.t * bb.height) / st.height(); box.tw = (e.r - e.l) * bb.width / st.width(); box.th = (e.b - e.t) * bb.height / st.height(); }
    boxen.push(box); });
  // volle Original-Auflösung der VDV-Einzelbilder nutzen (meist ~2-fach der Anzeige)
  let pr = 1.5; st.find('Image').forEach(n => { const im = n.image(); if (!n.isVisible() || !im || !im.naturalWidth) return; const bb = n.getClientRect(); if (bb.width > 40) pr = Math.max(pr, im.naturalWidth / bb.width); });
  pr = Math.min(2.5, pr);
  return { png: st.toDataURL({ pixelRatio: pr }), pr, w: st.width(), h: st.height(), boxen }; })()`;

const UEBERSICHT = `((produktUrl) => {
  const code = produktUrl.split('/').pop();
  const txt = e => (e ? e.innerText.replace(/\\s+/g, ' ').trim() : '');
  const karten = [...document.querySelectorAll('.cluster-item')].map(c => {
    const kat = (() => { let p = c.previousElementSibling; while (p) { const h = p.querySelector && p.querySelector('h5'); if (h && txt(h)) return txt(h); p = p.previousElementSibling; } return txt(c.querySelector('h5')); })();
    const motoren = [...c.querySelectorAll('.motor-select-button')].map(b => { const mid = b.getAttribute('data-mid'); const z = c.querySelector('.choose-engine[data-mid="' + mid + '"]');
      return { modell: txt(b.querySelector('b')), preis: txt(b.querySelector('.price')), motor: txt(b.querySelector('.white-space-wrap')), url: z ? z.getAttribute('data-url') : '' }; });
    const direkt = c.querySelector('a[href*="/configure/"]');
    const daten = [...c.querySelectorAll('.bike-card-data, .bike-data, li, .data-item')].map(txt).filter(Boolean).slice(0, 6);
    return { kat: txt(c.querySelector('h5')) || kat, name: txt(c.querySelector('h6')), motoren, url: direkt ? direkt.href : '', text: txt(c.querySelector('.bike-card')).slice(0, 300) };
  });
  const meine = karten.find(k => k.motoren.some(m => m.url.split('/').pop() === code) || (k.url && k.url.split('/').pop() === code));
  return { karten, meine };
})`;

// ---------- Hilfen ----------
const istVeloId = s => /^V\d{2}-ID-\d{6,10}$/i.test(String(s).trim());
const preisZahl = s => { const m = String(s || '').replace(/\./g, '').match(/(\d+)\s*€/); return m ? +m[1] : null; };
const nm = s => { const m = String(s || '').match(/(\d+)\s*Nm/); return m ? +m[1] : null; };

async function cookiesAblehnen(s) { try { await s.klickeText('Ablehnen'); } catch (_) { /* kein Banner */ } }

async function setzeOption(s, produktUrl, url) {
  await s.werte(`fetch(${JSON.stringify(url)}, { headers: { 'X-Requested-With': 'XMLHttpRequest' } }).then(r => r.status)`);
  await s.geheZu(produktUrl); await s.warte(1800);
}

async function beschreibung(s, infoUrl) {
  if (!infoUrl) return '';
  try { let html = await s.werte(`fetch(${JSON.stringify(infoUrl)}, { headers: { 'X-Requested-With': 'XMLHttpRequest' } }).then(r => r.text())`);
    try { const j = JSON.parse(html); if (j && j.html) html = j.html; } catch (_) {}
    const t = String(html).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#\d+;/g, '').split('\n').map(x => x.trim()).filter(Boolean);
    return t.join('\n').slice(0, 1200);
  } catch (_) { return ''; }
}

// Reihenfolge, in der Teile schon vor Filmbeginn gesetzt werden (Kunde sieht sofort "sein" Rad in Farbe und Rahmenform)
const VORAB = /^(RAHMEN|RAHMENFARBE|DEKOR|RAHMENFORM|RAHMENGRÖSSE|FARBE)$/;

async function auslesen(driver, veloId, melde = () => {}) {
  veloId = String(veloId).trim().toUpperCase();
  if (!istVeloId(veloId)) throw new Error('Das sieht nicht wie eine Velo-ID aus (Beispiel: V27-ID-01821328).');
  const warn = [];
  // 1) Kundenkonfiguration
  melde('Öffne Velo-ID ' + veloId);
  const k = await driver.neueSitzung();
  await k.geheZu(`${BASIS}/de-de/my-velo/${veloId}`); await k.warte(1500); await cookiesAblehnen(k); await k.warte(1200);
  const kunde = await k.werte(PAGE_LESEN);
  if (!kunde || !kunde.gruppen.length || !/\/configure\//.test(kunde.url)) { await k.schliessen(); throw new Error('Zu dieser Velo-ID wurde keine Konfiguration gefunden.'); }
  const produktUrl = kunde.url.replace(/[?#].*$/, '');
  const endRender = await k.werte(RENDER);
  // Beschreibungen der gewählten Optionen (VDV-eigene Texte)
  melde('Lese Beschreibungen der gewählten Teile');
  for (const g of kunde.gruppen) for (const q of g.q) { const o = q.o[q.a]; if (o && o.info && !/^ohne$/i.test(o.t)) o.text = await beschreibung(k, o.info); }
  await k.schliessen();

  // 2) Modellfamilie & Motoren aus der Übersicht
  melde('Lese Modellübersicht');
  const u = await driver.neueSitzung();
  await u.geheZu(`${BASIS}/de-de/e-Bikes`); await u.warte(1500); await cookiesAblehnen(u);
  const ueb = await u.werte(`(${UEBERSICHT})(${JSON.stringify(produktUrl)})`);
  await u.schliessen();
  const familie = ueb.meine || { kat: '', name: kunde.titel, motoren: [] };
  if (!familie.motoren.length) familie.motoren = [{ modell: kunde.titel, motor: kunde.motorText, preis: '', url: produktUrl }];
  familie.motoren.forEach(m => { m.nm = nm(m.motor); });
  familie.nachbarn = ueb.karten.filter(c => c.kat === familie.kat).slice(0, 6).map(c => ({ n: c.name, text: c.text }));

  // 3) Basis = Werkseinstellung des Produkts, dann Klick für Klick zur Kundenkonfiguration
  melde('Baue die Konfiguration Schritt für Schritt nach');
  const s = await driver.neueSitzung();
  await s.geheZu(produktUrl); await s.warte(1500); await cookiesAblehnen(s); await s.warte(800);
  let basis = await s.werte(PAGE_LESEN);
  const wunsch = []; // Kundenwahl je Frage in Konfigurator-Reihenfolge
  for (const g of kunde.gruppen) for (const q of g.q) {
    const o = q.o[q.a]; if (o) wunsch.push({ g: g.id, q: q.n, titel: o.t, pk: q.pk });
    for (const i of q.extra || []) wunsch.push({ g: g.id, q: q.n, titel: q.o[i].t, pk: false, extra: true });
  }
  // Nur Entwicklung/Werbefilm: andere Rahmenfarbe erzwingen (VF_FARBE="Scarlet Red glanz")
  if (process.env.VF_FARBE) for (const w of wunsch) if (w.q === 'RAHMENFARBE') w.titel = process.env.VF_FARBE;
  const finde = (seite, qn) => { for (const g of seite.gruppen) for (const q of g.q) if (q.n === qn) return q; return null; };
  // Vorab: Rahmen + Farbe + Dekor
  for (const w of wunsch.filter(w => VORAB.test(w.q))) {
    const q = finde(basis, w.q); if (!q) continue; const o = q.o.find(x => x.t === w.titel);
    if (o && q.o[q.a]?.t !== w.titel) { await setzeOption(s, produktUrl, o.url); basis = await s.werte(PAGE_LESEN); }
  }
  const renders = [await s.werte(RENDER)]; const schritte = []; let seite = basis;
  const start = { preis: preisZahl(basis.preis), kg: basis.kg, seite: basis };
  for (const w of wunsch) {
    if (VORAB.test(w.q)) continue;
    const q = finde(seite, w.q);
    if (process.env.DEBUG) console.log('DBG', w.q, q ? q.a + ' ' + (q.o[q.a] && q.o[q.a].t) : 'kein q', '->', w.titel);
    if (!q) { warn.push(`„${w.q}“ ist in der Werkseinstellung nicht sichtbar (Abhängigkeit) – übersprungen.`); continue; }
    if (w.pk) { if (q.o[0] && q.o[0].aktiv) continue; await setzeOption(s, produktUrl, q.o[0].url); }
    else { if (!w.extra && q.o[q.a]?.t === w.titel) continue; const o = q.o.find(x => x.t === w.titel); if (w.extra && o && o.aktiv) continue;
      if (!o) { warn.push(`Option „${w.titel}“ (${w.q}) nicht wählbar – übersprungen.`); continue; }
      for (let versuch = 0; versuch < 3; versuch++) {
        const neu = finde(seite, w.q); const oo = neu && neu.o.find(x => x.t === w.titel); if (!oo) break;
        await setzeOption(s, produktUrl, oo.url); await s.warte(600 * versuch);
        seite = await s.werte(PAGE_LESEN); const chk = finde(seite, w.q); const ok = chk && chk.o.find(x => x.t === w.titel);
        if (ok && ok.aktiv) break;
        if (versuch === 2) warn.push(`„${w.titel}“ ließ sich nicht setzen.`);
      } }
    seite = await s.werte(PAGE_LESEN); renders.push(await s.werte(RENDER));
    const kq = finde(kunde, w.q); const ko = kq && kq.o[kq.a];
    schritte.push({ g: w.g, q: w.q, titel: w.titel, pk: w.pk, img: renders.length - 1, preis: preisZahl(seite.preis), text: ko ? ko.text || '' : '', preisOpt: ko ? ko.p : '' });
    melde(`Schritt ${schritte.length}: ${w.q} → ${w.titel}`);
  }
  const ende = { preis: preisZahl(seite.preis), kg: seite.kg };
  if (ende.preis !== preisZahl(kunde.preis)) warn.push(`Endpreis Nachbau ${ende.preis} € ≠ Kundenpreis ${kunde.preis} – Video nutzt den Kundenpreis.`);
  await s.schliessen();
  return { veloId, produktUrl, modell: kunde.titel, motorText: kunde.motorText, familie, kunde, start, schritte, renders, endRender, ende, kundenPreis: preisZahl(kunde.preis), kundenKg: kunde.kg, warn, stand: new Date().toISOString() };
}

module.exports = { auslesen, istVeloId, preisZahl };
