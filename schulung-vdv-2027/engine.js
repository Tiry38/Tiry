/* VDV Konfigurator 2027 – interne Schulung Velocenter.
   Deterministische Engine: seek(t) setzt jedes Bild allein aus der Zeit (parallel renderbar).
   Zeiten kommen aus build/zeiten.js (gemessene Sprecher-Abschnitte je Szene), Inhalte aus drehbuch.js. */
(() => {
const Q = new URLSearchParams(location.search);
const W = 1920, H = 1080;
const DB = window.DREHBUCH, ZT = window.ZEITEN || {};
const $ = s => document.querySelector(s);
const film = $('#film'); film.style.width = W + 'px'; film.style.height = H + 'px';
const zoom = +Q.get('zoom') || 1; if (zoom !== 1) { film.style.transform = `scale(${zoom})`; film.style.transformOrigin = '0 0'; }

/* ---------- Mathe ---------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
function spring(t, f = 1.3, z = 0.78) { if (t <= 0) return 0; const w = 2 * Math.PI * f; if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t)); }
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const eOut = k => 1 - Math.pow(1 - clamp(k), 3);
const euro = n => Math.round(n).toLocaleString('de-DE') + ' €';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const md = s => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>'); // *Akzent* -> orange
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ---------- Zeitplan aus Sprecherzeiten ---------- */
const VOR = 0.7, NACH = 1.6; // Ruhe vor dem ersten Wort und nach dem letzten (Lesezeit)
const szenen = []; let T = 0;
DB.szenen.forEach((s, i) => {
  const z = ZT[s.id]; const beats = [];
  if (z) { for (const b of z.beats) beats.push({ t: VOR + b.t0, d: b.d }); }
  else { let t = VOR; for (const x of s.sprich) { const d = Math.max(1.6, x.length / 14); beats.push({ t, d }); t += d + 0.5; } }
  const ende = beats.length ? beats[beats.length - 1].t + beats[beats.length - 1].d : 2;
  const dauer = Math.max(s.min || 0, ende + (s.nach !== undefined ? s.nach : NACH));
  szenen.push({ ...s, i, t0: T, dauer, beats }); T += dauer;
});
const TOTAL = T;
const KAP = DB.kapitel;
const kapStart = KAP.map((_, k) => { const s = szenen.find(x => x.kap === k); return s ? s.t0 : TOTAL; });

/* ---------- Rahmen ---------- */
const rail = $('#rail'); const ticks = KAP.map((k, i) => { const d = document.createElement('div'); d.className = 'tick'; d.style.top = (190 + i * 70) + 'px';
  d.innerHTML = `<i></i>${String(i).padStart(2, '0')}`; rail.appendChild(d); return d; });
const prog = document.createElement('div'); prog.className = 'prog'; rail.appendChild(prog);
// statische Körnung (kein Flimmern)
{ const c = $('#grain'); c.width = W; c.height = H; const g = c.getContext('2d'); const im = g.createImageData(W, H); const r = rng(7);
  for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }

/* ---------- Bausteine ---------- */
const stage = $('#stage');
const el = (cls, html, parent, st) => { const d = document.createElement('div'); if (cls) d.className = cls; if (html !== undefined) d.innerHTML = html; if (st) Object.assign(d.style, st); (parent || stage).appendChild(d); return d; };
const bilder = {}; const ladeBild = src => bilder[src] || (bilder[src] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
const BILD = n => 'bilder/' + n;

function rad(parent, name, box) { // freigestelltes Rendering mit Lichtscan-Aufbau
  const bo = el('boden', '', parent, { left: (box.x + box.w * .06) + 'px', top: (box.y + box.w * .5) + 'px', width: (box.w * .88) + 'px', height: (box.w * .16) + 'px' });
  const w = el('bild', `<img src="${BILD(name)}">`, parent, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px' });
  const scan = el('scan', '', parent, { top: box.y + 'px', height: box.w * 0.62 + 'px', opacity: 0 });
  return { w, scan, box, bo };
}
function setRad(r, lt, ein = 0, aus = 1e9) { // Aufbau von links nach rechts per Lichtkante
  const k = ease(clamp((lt - ein) / 1.6)); const o = clamp((aus - lt) / 0.5);
  r.w.style.clipPath = `inset(0 ${(1 - k) * 100}% 0 0)`; r.w.style.opacity = o;
  r.scan.style.left = (r.box.x + r.box.w * k) + 'px'; r.scan.style.opacity = k > 0 && k < 1 ? o : 0; r.bo.style.opacity = k * o;
}
const auf = (e, lt, t, dy = 26, dauer = 1) => { const k = clamp(spring(lt - t, 1.25, .82)); e.style.opacity = clamp((lt - t) / 0.35); e.style.transform = `translateY(${(1 - k) * dy}px)`; return k; };

/* ---------- Szenen-Aufbau ---------- */
const BAU = {};
// Titel: riesige Typo „2027“, Inhaltsübersicht leuchtet Punkt für Punkt
BAU.titel = (s, r) => {
  const g = el('giant', '2027', r, { left: '120px', top: '40px', fontSize: '560px' });
  const m = el('marke abs', esc(s.marke || 'VELO DE VILLE · Schulungsfilm'), r, { left: '190px', top: '330px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '372px', width: '760px', fontSize: '84px' });
  const u = el('unter abs', esc(s.unter), r, { left: '190px', top: '600px', width: '700px' });
  const rr = s.bild ? rad(r, s.bild, { x: 150, y: 720, w: 500 }) : null;
  const liste = (s.ende ? [] : KAP.slice(1)).map((x, i) => el('inh', `<span class="n">${String(i + 1).padStart(2, '0')}</span><span>${esc(x.titel)}</span>`, r, { left: '1010px', top: (300 + i * 68) + 'px', width: '840px' }));
  const strich = el('abs', '', r, { display: s.ende ? 'none' : 'block', left: '980px', top: '300px', width: '2px', height: '0px', background: 'var(--acc)' });
  return lt => {
    const gk = clamp(spring(lt, .5, .95)); g.style.opacity = gk; g.style.transform = `translateX(${(1 - gk) * -160}px)`;
    g.style.webkitTextStroke = `2px rgba(255,111,0,${.10 + .06 * Math.sin(lt * .6)})`;
    auf(m, lt, .3); auf(k, lt, .5); auf(u, lt, 1.0); if (rr) setRad(rr, lt, 1.2);
    const b = s.beats; let akt = -1;
    liste.forEach((e, i) => { const tb = b[i + 1] ? b[i + 1].t : 1e9; auf(e, lt, Math.min(1.4 + i * .12, b[1] ? b[1].t - .3 : 3), 16); if (lt >= tb - .15) akt = i; });
    liste.forEach((e, i) => { const on = i === akt; e.style.color = on ? 'var(--ink)' : (akt > i ? 'var(--ink2)' : 'var(--ink3)'); e.querySelector('.n').style.color = on ? 'var(--acc)' : '#5d5a55'; });
    strich.style.top = (300 + Math.max(0, akt) * 68 + 6) + 'px'; strich.style.height = akt >= 0 ? '40px' : '0px';
  };
};
// Kapitelkarte: riesige Konturziffer, Titel, Untertitel
BAU.kapitel = (s, r) => {
  const nr = String(s.kap).padStart(2, '0');
  const g = el('giant', nr, r, { left: '640px', top: '90px' });
  const m = el('marke abs', 'Kapitel ' + nr, r, { left: '190px', top: '380px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '420px', width: '1100px', fontSize: '104px' });
  const u = el('unter abs', esc(s.unter || ''), r, { left: '190px', top: '660px', width: '900px' });
  const lin = el('abs', '', r, { left: '190px', top: '630px', height: '2px', background: 'var(--acc)', width: '0px' });
  return lt => { const kk = clamp(spring(lt, .7, .9)); g.style.transform = `translateX(${(1 - kk) * 220}px)`; g.style.opacity = kk;
    g.style.webkitTextStroke = `2px rgba(255,111,0,${.18 + .1 * Math.sin(lt * .8)})`;
    auf(m, lt, .25); auf(k, lt, .4); auf(u, lt, s.beats[0].t + .3); lin.style.width = eOut((lt - .7) / 1.2) * 180 + 'px'; };
};
// Tafel: Kopf + Punkte (Begriff/Inhalt), optional Rad
BAU.tafel = (s, r) => {
  const mitBild = !!s.bild; const x0 = mitBild ? 1060 : 190; const wT = mitBild ? 780 : 1500;
  if (s.giant) el('giant', esc(s.giant), r, { left: mitBild ? '120px' : '700px', top: '150px', fontSize: '420px' });
  const rr = mitBild ? rad(r, s.bild, { x: 140, y: s.bildY || 250, w: 880 }) : null;
  const bl = mitBild && s.bildText ? el('abs', esc(s.bildText), r, { left: '150px', top: ((s.bildY || 250) + 880 * .62 + 10) + 'px', font: '500 20px Sora', letterSpacing: '.14em', color: 'var(--ink3)', textTransform: 'uppercase' }) : null;
  const m = s.marke ? el('marke abs', esc(s.marke), r, { left: x0 + 'px', top: '150px' }) : null;
  const k = el('kopf abs', md(s.kopf), r, { left: x0 + 'px', top: '190px', width: wT + 'px', fontSize: (s.kopfGr || (mitBild ? 62 : 76)) + 'px' });
  const yP = s.yPunkte || (mitBild ? 400 : 420); const dy = s.dy || (mitBild ? 118 : 112);
  const pk = (s.punkte || []).map((p, i) => { const e = el('pkt', `<span class="k">${esc(p[0])}</span><span class="v">${md(p[1])}${p[2] ? `<small>${md(p[2])}</small>` : ''}</span>`, r, { left: x0 + 'px', top: (yP + i * dy) + 'px', width: wT + 'px', gridTemplateColumns: (s.kBreite || 210) + 'px 1fr' });
    const z = el('zeile', '', r, { left: x0 + 'px', width: wT + 'px', top: (yP + i * dy - 22) + 'px' }); return { e, z }; });
  return lt => { if (rr) setRad(rr, lt, .1); if (bl) auf(bl, lt, 1.6, 10); if (m) auf(m, lt, .1); auf(k, lt, .25);
    pk.forEach((p, i) => { const b = s.beats[i + 1]; const t = b ? b.t : (s.beats[0].t + 1 + i * .8); auf(p.e, lt, t - .15, 22); p.z.style.opacity = clamp((lt - t + .3) / .4) * .9; }); };
};
// Konfigurator-Panel (Dark-Nachbau einer Optionsgruppe), Cursor klickt Optionen, Infozeile erklärt
BAU.optionen = (s, r) => {
  const P = { x: 1010, y: 150, w: 790 };
  const bl = [s.bild, ...(s.klick || []).map(c => c.bild)].filter((x, i, A) => x && A.indexOf(x) === i);
  const rads = {}; bl.forEach(n => rads[n] = rad(r, n, { x: 150, y: 300, w: 820 })); const rr = s.bild ? rads[s.bild] : null;
  const pz = s.preis ? el('abs', '', r, { left: '190px', top: '830px', font: '700 64px Sora', letterSpacing: '-.02em', color: 'var(--ink)' }) : null;
  const pl = s.preis ? el('abs', esc(s.preisText || 'Gesamtpreis laut Konfigurator'), r, { left: '194px', top: '808px', font: '600 15px Sora', letterSpacing: '.2em', textTransform: 'uppercase', color: 'var(--ink3)' }) : null;
  const m = el('marke abs', esc(s.marke || ''), r, { left: '190px', top: '150px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '188px', width: '780px', fontSize: '58px' });
  const pan = el('panel', '', r, { left: P.x + 'px', top: P.y + 'px', width: P.w + 'px' });
  el('ph', `<span class="n">${esc(s.gruppe)}</span><span class="g">${esc(s.reiter || '')}</span>`, pan);
  const opts = s.optionen.map(o => { const d = el('opt', `<div class="hl"></div><span class="dot"></span><span class="t">${esc(o[0])}</span><span class="p">${esc(o[1] || 'inkl.')}</span>${o[2] ? `<span class="amp" style="background:${o[2] === 'g' ? 'var(--ok)' : 'var(--wait)'}"></span>` : ''}`, pan); return d; });
  const infoY = P.y + 92 + s.optionen.length * 66 + 30;
  const info = s.infoLinks ? el('info', '<div class="ik"></div><div class="iv"></div>', r, { left: '190px', top: '420px', width: '760px' }) : el('info', '<div class="ik"></div><div class="iv"></div>', r, { left: P.x + 'px', top: Math.min(infoY, 800) + 'px', width: P.w + 'px' });
  if (rr && infoY > 800) {} // Panel lang: Info bleibt im Bild
  const leg = s.legende ? el('abs', esc(s.legende), r, { left: '190px', top: '880px', width: '760px', font: '400 22px/1.4 Outfit', color: 'var(--ink3)' }) : null;
  const klick = s.klick || []; // [{o, k, v, weg:[...]}] je Beat ab 1
  return (lt, glob) => {
    // aktuelles Bild: letztes Klick-Bild, Wechsel per Lichtkante
    let bildAkt = s.bild, tB = .2, bildVor = null; klick.forEach((c, i) => { const bt = s.beats[i + 1]; if (bt && c.bild && lt >= bt.t - .25 && c.bild !== bildAkt) { bildVor = bildAkt; bildAkt = c.bild; tB = bt.t - .25; } });
    Object.entries(rads).forEach(([n, R]) => { if (n === bildAkt) setRad(R, lt, tB); else if (n === bildVor) { const kb = ease(clamp((lt - tB) / 1.6)); R.w.style.clipPath = `inset(0 0 0 ${kb * 100}%)`; R.w.style.opacity = 1; R.scan.style.opacity = 0; R.bo.style.opacity = 1 - kb; } else { R.w.style.opacity = 0; R.scan.style.opacity = 0; R.bo.style.opacity = 0; } });
    if (pz) { let p0 = s.preis, p1 = s.preis, tp = 0; klick.forEach((c, i) => { const bt = s.beats[i + 1]; if (bt && c.preis && lt >= bt.t - .25) { p0 = p1; p1 = c.preis; tp = bt.t - .25; } });
      pz.textContent = euro(lerp(p0, p1, ease(clamp((lt - tp) / 1.1)))); auf(pz, lt, .6, 12); pl.style.opacity = clamp((lt - .6) / .4); }
    auf(m, lt, .1); auf(k, lt, .25); if (leg) auf(leg, lt, 1.2, 10);
    const pk = clamp(spring(lt - .35, 1, .88)); pan.style.opacity = clamp(lt / .5); pan.style.transform = `translateX(${(1 - pk) * 60}px)`;
    let akt = s.start !== undefined ? s.start : -1, ik = '', iv = '', tk = -9, wegSet = new Set();
    let auch = []; klick.forEach((c, i) => { const b = s.beats[i + 1]; if (b && lt >= b.t - .25) { if (c.o !== undefined && c.o !== null) akt = c.o; auch = c.auch || []; ik = c.k || ''; iv = c.v || ''; tk = b.t - .25; (c.weg || []).forEach(x => wegSet.add(x)); } });
    opts.forEach((d, i) => { const on = i === akt || auch.includes(i); d.querySelector('.dot').style.setProperty('--s', on ? 1 : 0); d.querySelector('.hl').style.opacity = on ? 1 : 0; d.style.color = on ? 'var(--ink)' : ''; d.classList.toggle('weg', wegSet.has(i)); d.style.opacity = wegSet.has(i) ? .55 : 1; });
    info.querySelector('.ik').textContent = ik; info.querySelector('.iv').innerHTML = md(iv);
    const ie = clamp((lt - tk) / .45); info.style.opacity = ik || iv ? ie : 0; info.style.transform = `translateY(${(1 - eOut(ie)) * 14}px)`;
    // Cursor
    if (glob.cur) { const ci = klick.findIndex((c, i) => s.beats[i + 1] && lt < s.beats[i + 1].t - .25); const naechst = ci < 0 ? null : klick[ci];
      const ziel = naechst && naechst.o !== undefined && naechst.o !== null ? naechst.o : (akt >= 0 ? akt : 0);
      glob.cur.x = P.x + P.w * .62; glob.cur.y = P.y + 92 + ziel * 66 + 33; glob.cur.on = lt > .8 && lt < s.dauer - .4; glob.cur.klicks = klick.map((c, i) => s.beats[i + 1] ? s.beats[i + 1].t - .25 : 1e9).filter((x, i) => klick[i].o !== undefined && klick[i].o !== null); }
  };
};
// Vergleich 2026 / 2027
BAU.vergleich = (s, r) => {
  const x0 = 190, wT = 1620;
  const m = el('marke abs', esc(s.marke || ''), r, { left: x0 + 'px', top: '140px' });
  const k = el('kopf abs', md(s.kopf), r, { left: x0 + 'px', top: '176px', width: '1600px', fontSize: '58px' });
  const hd = el('vgh', `<span></span><span style="color:var(--ink3)">${esc(s.links || '2026')}</span><span style="color:var(--acc)">${esc(s.rechts || '2027')}</span>`, r, { left: x0 + 'px', top: '300px', width: wT + 'px' });
  const yz = 352, dz = s.dz || Math.min(92, 600 / s.zeilen.length);
  const zs = s.zeilen.map((z, i) => el('vg', `<span class="k">${esc(z[0])}</span><span class="a">${md(z[1])}</span><span class="b">${z[3] ? '<span class="neu">' + esc(z[3]) + '</span>' : ''}${md(z[2])}</span>`, r, { left: x0 + 'px', top: (yz + i * dz) + 'px', width: wT + 'px', minHeight: dz + 'px' }));
  return lt => { auf(m, lt, .1); auf(k, lt, .25); auf(hd, lt, .5, 10);
    zs.forEach((z, i) => { const b = s.beats[i + 1]; const t = b ? b.t : s.beats[0].t + 1 + i; auf(z, lt, t - .15, 18);
      const akt = lt >= t - .15 && (!s.beats[i + 2] || lt < s.beats[i + 2].t - .15); z.style.background = akt ? 'rgba(255,111,0,.07)' : 'transparent'; }); };
};
// Warnkarten: Wenn du X wählst -> Y
BAU.warnung = (s, r) => {
  const x0 = 190;
  const m = el('marke abs', esc(s.marke || 'Stolperfalle'), r, { left: x0 + 'px', top: '140px' });
  const k = el('kopf abs', md(s.kopf), r, { left: x0 + 'px', top: '176px', width: '1600px', fontSize: '58px' });
  const dy = s.dy || 150;
  const fs = s.faelle.map((f, i) => { const e = el('wk', `<div class="w"><small>Wenn du wählst</small>${md(f[0])}</div><div class="pf"></div><div class="d"><small>${esc(f[2] || 'dann')}</small>${md(f[1])}</div>`, r, { left: x0 + 'px', top: (320 + i * dy) + 'px', width: '1600px' });
    const z = el('zeile', '', r, { left: x0 + 'px', width: '1600px', top: (320 + i * dy - 24) + 'px' }); return { e, z }; });
  return lt => { auf(m, lt, .1); auf(k, lt, .25); fs.forEach((f, i) => { const b = s.beats[i + 1]; const t = b ? b.t : 2 + i; auf(f.e, lt, t - .15, 20); f.z.style.opacity = clamp((lt - t) / .4);
    const pf = f.e.querySelector('.pf'); pf.style.transform = `scaleX(${eOut((lt - t) / .7)})`; pf.style.transformOrigin = 'left'; }); };
};
// Achse: Räder nebeneinander mit Werten
BAU.achse = (s, r) => {
  const m = el('marke abs', esc(s.marke || ''), r, { left: '190px', top: '140px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '176px', width: '1600px', fontSize: '58px' });
  const n = s.raeder.length, bw = 1620 / n;
  const ax = el('ax', '', r, { left: '190px', top: '640px', width: '0px' });
  const rs = s.raeder.map((x, i) => { const bx = 190 + i * bw; const rr = rad(r, x.bild, { x: bx + 10, y: 330, w: bw - 60 });
    const t = el('abs', `<div style="font:700 40px Sora;letter-spacing:-.01em">${esc(x.name)}</div><div style="font:400 25px/1.4 Outfit;color:var(--ink2);margin-top:12px">${md(x.text)}</div>`, r, { left: bx + 10 + 'px', top: '670px', width: (bw - 60) + 'px' });
    const w = el('abs', x.werte.map(v => `<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding:9px 0"><span style="font:600 15px Sora;letter-spacing:.16em;color:var(--ink3);text-transform:uppercase">${esc(v[0])}</span><span style="font:500 25px Outfit">${esc(v[1])}</span></div>`).join(''), r, { left: bx + 10 + 'px', top: '820px', width: (bw - 60) + 'px' });
    return { rr, t, w }; });
  return lt => { auf(m, lt, .1); auf(k, lt, .25); ax.style.width = eOut((lt - .5) / 1.5) * 1620 + 'px';
    rs.forEach((x, i) => { const b = s.beats[i + 1]; const t = b ? b.t : 1 + i; setRad(x.rr, lt, t - .5); auf(x.t, lt, t, 16); auf(x.w, lt, t + .4, 16); }); };
};
// Merken: nummerierte Punkte
BAU.merken = (s, r) => {
  const m = el('marke abs', esc(s.marke || 'Zum Merken'), r, { left: '190px', top: '140px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '176px', width: '1600px', fontSize: '58px' });
  const dy = s.dy || 98;
  const ps = s.punkte.map((p, i) => el('mk', `<span class="n">${i + 1}</span><span class="t">${md(p)}</span>`, r, { left: '190px', top: (300 + i * dy) + 'px', width: '1600px' }));
  return lt => { auf(m, lt, .1); auf(k, lt, .25); ps.forEach((p, i) => { const b = s.beats[i + 1]; auf(p, lt, (b ? b.t : 1 + i) - .15, 18); }); };
};
// Screenshot des echten Konfigurators: Kamera zoomt auf die jeweilige Markierung
BAU.screenshot = (s, r) => {
  const sx = s.box || { x: 760, y: 150, w: 1060, h: 664 };
  const m = el('marke abs', esc(s.marke || 'So sieht es bei VELO DE VILLE aus'), r, { left: '190px', top: '150px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '188px', width: '520px', fontSize: '54px' });
  const sh = el('shot', '', r, { left: sx.x + 'px', top: sx.y + 'px', width: sx.w + 'px', height: sx.h + 'px' });
  const inn = el('abs', `<img src="${BILD(s.bild)}" style="display:block;width:100%">`, sh, { left: 0, top: 0, width: sx.w + 'px', transformOrigin: '0 0' });
  const ih = sx.w * (s.verh || 0.6267);
  const mk = (s.marken || []).map(x => ({ b: el('mark', '', inn, { left: x[0] * 100 + '%', top: x[1] * ih + 'px', width: x[2] * 100 + '%', height: x[3] * ih + 'px', opacity: 0 }), x }));
  const tx = el('info', '<div class="ik"></div><div class="iv"></div>', r, { left: '190px', top: '480px', width: '520px' });
  const kam = (i) => { if (i < 0) return { z: 1, x: 0, y: 0 }; const x = mk[i].x; const mw = x[2] * sx.w, mh = x[3] * ih;
    const z = Math.min(2.4, Math.max(1, Math.min(sx.w * .55 / mw, sx.h * .45 / mh))); const cx = (x[0] + x[2] / 2) * sx.w, cy = x[1] * ih + mh / 2;
    let tx = sx.w / 2 - cx * z, ty = sx.h / 2 - cy * z; tx = Math.min(0, Math.max(sx.w - sx.w * z, tx)); ty = Math.min(0, Math.max(sx.h - ih * z, ty)); return { z, x: tx, y: ty }; };
  return (lt, glob) => { auf(m, lt, .1); auf(k, lt, .25); const kk = clamp(spring(lt - .3, .9, .9)); sh.style.opacity = clamp(lt / .5); sh.style.transform = `translateY(${(1 - kk) * 40}px)`;
    let akt = -1, tA = 0, vor = -1; mk.forEach((x, i) => { const b = s.beats[i + 1]; if (b && lt >= b.t - .4) { vor = akt; akt = i; tA = b.t - .4; } });
    const A = kam(vor), Z = kam(akt), e = ease(clamp((lt - tA) / 1.3));
    const z = lerp(A.z, Z.z, e), X = lerp(A.x, Z.x, e), Y = lerp(A.y, Z.y, e); inn.style.transform = `translate(${X}px,${Y}px) scale(${z})`;
    mk.forEach((x, i) => { x.b.style.opacity = i === akt ? clamp((lt - tA - .8) / .4) : 0; x.b.style.borderWidth = (3 / z) + 'px'; });
    const a = mk[akt]; tx.style.opacity = a ? clamp((lt - tA - .5) / .4) : 0;
    if (a) { tx.querySelector('.ik').textContent = a.x[4] || ''; tx.querySelector('.iv').innerHTML = md(a.x[5] || ''); }
    if (glob.cur && a && s.cursor !== false) { glob.cur.x = sx.x + X + (a.x[0] + a.x[2] * .5) * sx.w * z; glob.cur.y = sx.y + Y + (a.x[1] * ih + a.x[3] * ih * .5) * z; glob.cur.on = lt > tA + 1.2; glob.cur.klicks = []; }
  };
};
// Quiz: Frage, drei Antworten, Countdown, Auflösung
BAU.quiz = (s, r) => {
  const m = el('marke abs', 'Kurze Frage', r, { left: '190px', top: '150px' });
  const k = el('kopf abs', md(s.frage), r, { left: '190px', top: '188px', width: '1300px', fontSize: '62px' });
  const qs = s.antworten.map((a, i) => el('qz', `<span class="b">${'ABC'[i]}</span><span class="t">${md(a)}</span>`, r, { left: '190px', top: (440 + i * 116) + 'px', width: '1100px' }));
  const ring = el('uhrring', `<svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="66" fill="none" stroke="#2c2c31" stroke-width="8"/><circle class="c" cx="75" cy="75" r="66" fill="none" stroke="#FF6F00" stroke-width="8" stroke-dasharray="414.7" stroke-linecap="round"/></svg><div class="z"></div>`, r, { left: '1500px', top: '470px' });
  const erk = el('info', '<div class="ik">Auflösung</div><div class="iv"></div>', r, { left: '190px', top: '820px', width: '1400px' });
  erk.querySelector('.iv').innerHTML = md(s.erklaerung);
  return lt => { auf(m, lt, .1); auf(k, lt, .25); qs.forEach((q, i) => auf(q, lt, .9 + i * .25, 18));
    const tq = s.beats[0].t + s.beats[0].d + .3, tl = s.beats[1] ? s.beats[1].t - .2 : tq + 6, dur = Math.max(.1, tl - tq);
    const rest = clamp((tl - lt) / dur); ring.style.opacity = lt > tq - .3 && lt < tl + .6 ? 1 : 0;
    ring.querySelector('.c').style.strokeDashoffset = (1 - rest) * 414.7; ring.querySelector('.z').textContent = lt < tl ? Math.ceil(rest * dur) : '';
    const los = lt >= tl; qs.forEach((q, i) => { q.classList.toggle('richtig', los && i === s.richtig); q.classList.toggle('falsch', los && i !== s.richtig); });
    erk.style.opacity = clamp((lt - tl - .4) / .5); erk.style.transform = `translateY(${(1 - eOut((lt - tl - .4) / .6)) * 16}px)`; };
};
// Kundenfrage: großes Zitat, dann die Musterantwort
BAU.kunde = (s, r) => {
  const m = el('marke abs', 'Das fragt der Kunde', r, { left: '260px', top: '200px' });
  const z = el('zitat', md(s.frage), r, { left: '260px', top: '260px', width: '1450px' });
  const a = el('antw', '<div class="ik">So erklärst du es</div><div class="iv"></div>', r, { left: '260px', top: (s.yAntwort || 560) + 'px', width: '1450px' });
  a.querySelector('.iv').innerHTML = md(s.antwort);
  return lt => { auf(m, lt, .1); auf(z, lt, .3, 30); const tb = s.beats[1] ? s.beats[1].t : 3; auf(a, lt, tb - .2, 20); };
};
// Wandel: Rad A wird zu Rad B, Zahl zählt um
BAU.wandel = (s, r) => {
  const A = rad(r, s.bildA, { x: 140, y: 300, w: 980 }), B = rad(r, s.bildB, { x: 140, y: 300, w: 980 });
  const m = el('marke abs', esc(s.marke || ''), r, { left: '190px', top: '150px' });
  const k = el('kopf abs', md(s.kopf), r, { left: '190px', top: '188px', width: '1500px', fontSize: '62px' });
  const la = el('abs', esc(s.labelA), r, { left: '1200px', top: '330px', font: '600 22px Sora', letterSpacing: '.16em', color: 'var(--ink3)', textTransform: 'uppercase' });
  const zl = el('zahl', '', r, { left: '1190px', top: '380px' });
  const lb = el('abs', esc(s.labelB), r, { left: '1200px', top: '330px', font: '600 22px Sora', letterSpacing: '.16em', color: 'var(--acc)', textTransform: 'uppercase' });
  const dz = el('abs', md(s.differenz || ''), r, { left: '1200px', top: '600px', width: '620px', font: '500 36px/1.3 Outfit', color: 'var(--ink)' });
  return lt => { auf(m, lt, .1); auf(k, lt, .25);
    const tw = s.beats[1] ? s.beats[1].t : 3; setRad(A, lt, .2, tw + .2); 
    const kb = ease(clamp((lt - tw) / 1.6)); B.w.style.clipPath = `inset(0 ${(1 - kb) * 100}% 0 0)`; B.w.style.opacity = 1; B.scan.style.left = (B.box.x + B.box.w * kb) + 'px'; B.scan.style.opacity = kb > 0 && kb < 1 ? 1 : 0;
    A.w.style.clipPath = `inset(0 0 0 ${kb * 100}%)`; A.w.style.opacity = 1;
    const v = lerp(s.wertA, s.wertB, ease(clamp((lt - tw - .2) / 1.8)));
    zl.innerHTML = v.toFixed(s.stellen || 0).replace('.', ',') + `<small>${esc(s.einheit || '')}</small>`; auf(zl, lt, .8, 20);
    la.style.opacity = clamp((lt - .8) / .4) * (1 - clamp((lt - tw) / .4)); lb.style.opacity = clamp((lt - tw) / .4);
    const td = s.beats[2] ? s.beats[2].t : tw + 2.4; auf(dz, lt, td - .2, 16); };
};

/* ---------- Szenen anlegen ---------- */
szenen.forEach(s => { const r = el('sz'); s.r = r; s.draw = BAU[s.typ](s, r); });

/* ---------- seek ---------- */
const glob = { cur: null };
let curX = W * .6, curY = H * .5; // wird deterministisch pro seek aus Zielen berechnet
function seek(t) {
  t = clamp(t, 0, TOTAL - 1e-3);
  let ai = szenen.findIndex(s => t >= s.t0 && t < s.t0 + s.dauer); if (ai < 0) ai = szenen.length - 1;
  const S = szenen[ai]; const lt = t - S.t0;
  // Szenenwechsel: alte Szene blendet aus, Lichtklinge fährt durchs Bild
  const UE = .7; const prev = szenen[ai - 1];
  szenen.forEach(s => s.r.style.display = 'none');
  S.r.style.display = 'block';
  const ein = clamp(lt / UE); S.r.style.opacity = ein; S.r.style.filter = ein < 1 ? `blur(${(1 - ein) * 6}px)` : 'none';
  if (prev && lt < UE * .6) { prev.r.style.display = 'block'; prev.r.style.opacity = 1 - clamp(lt / (UE * .6)); prev.draw(prev.dauer + lt, { cur: null }); }
  const bl = $('#blade'); const bk = lt / UE; bl.style.opacity = ai > 0 && bk < 1 ? Math.sin(bk * Math.PI) : 0; bl.style.left = (120 + eOut(bk) * (W - 140)) + 'px';
  glob.cur = { x: 0, y: 0, on: false, klicks: [] };
  S.draw(lt, glob);
  // Cursor (deterministisch: Federweg zwischen den Zielen der letzten 1.2 s)
  const ce = $('#cur');
  if (glob.cur.on) { const back = (dt) => { const g2 = { cur: { x: 0, y: 0, on: false, klicks: [] } }; S.draw(Math.max(0, lt - dt), g2); return g2.cur; };
    const a = back(0.6), b = glob.cur; const k = .55; const x = lerp(a.x || b.x, b.x, k), y = lerp(a.y || b.y, b.y, k);
    S.draw(lt, glob); // Zustand wiederherstellen
    ce.style.opacity = 1; ce.style.transform = `translate(${x}px,${y}px)`;
    let last = -9; for (const c of glob.cur.klicks) if (c <= lt) last = c; const ck = lt - last;
    const press = ck < .25 ? Math.sin(ck / .25 * Math.PI) : 0; ce.querySelector('.ring').style.transform = `scale(${1 - press * .35})`;
    const rip = ce.querySelector('.rip'); if (ck < .7) { const rr = 13 + ck / .7 * 46; Object.assign(rip.style, { width: rr * 2 + 'px', height: rr * 2 + 'px', left: -rr + 'px', top: -rr + 'px', opacity: 1 - ck / .7 }); } else rip.style.opacity = 0;
  } else ce.style.opacity = 0;
  // Rahmen
  const kap = S.kap; ticks.forEach((d, i) => d.classList.toggle('on', i === kap));
  const ks = kapStart[kap], ke = kapStart[kap + 1] !== undefined ? kapStart[kap + 1] : TOTAL;
  prog.style.top = (190 + kap * 70) + 'px'; prog.style.height = (56 * clamp((t - ks) / (ke - ks))) + 'px';
  $('#kp').textContent = kap > 0 ? `Kapitel ${String(kap).padStart(2, '0')} · ${KAP[kap].titel}` : 'Inhalt';
  const mm = Math.floor(t / 60), ss = Math.floor(t % 60), MM = Math.floor(TOTAL / 60), SS = Math.floor(TOTAL % 60);
  $('#uhr').textContent = `${mm}:${String(ss).padStart(2, '0')} / ${MM}:${String(SS).padStart(2, '0')}`;
}

const alleBilder = [...document.querySelectorAll('img')].map(im => im.complete ? Promise.resolve() : new Promise(r => { im.onload = im.onerror = r; }));
window.__film = { W, H, TOTAL, szenen: szenen.map(s => ({ id: s.id, kap: s.kap, typ: s.typ, t0: s.t0, dauer: s.dauer, beats: s.beats })), seek,
  ready: Promise.all([document.fonts.ready, ...alleBilder]).then(() => new Promise(r => setTimeout(r, 300))).then(() => { seek(+Q.get('t') || 0); return true; }) };
})();
