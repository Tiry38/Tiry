'use strict';
// Gesamtablauf: Velo-ID -> Auslese -> KI-Schärfung -> Drehbuch -> Sprecher -> Ton -> Film (MP4) + Untertitel.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { PNG } = require('pngjs');
const { auslesen } = require('./auslese');
const { schaerfe } = require('./schaerfen');
const { displayFoto } = require('./displays');
const { baue } = require('./drehbuch');
const { sprich } = require('./tts');
const { sprichGeminiAlle, istGemini } = require('./tts-gemini');
const { sprichGoogle } = require('./tts-google');
const { mische } = require('./ton');

function kontur(pngBuf) { // Lichtlinien-Bild (Kanten) für den Aufbau-Effekt
  const im = PNG.sync.read(pngBuf), { width: w, height: h, data } = im, o = new PNG({ width: w, height: h });
  const L = new Float32Array(w * h), A = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const a = data[i * 4 + 3] / 255; A[i] = a; L[i] = (0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) / 255 * a; }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x;
    const gx = L[i + 1] - L[i - 1], gy = L[i + w] - L[i - w], ax = A[i + 1] - A[i - 1], ay = A[i + w] - A[i - w];
    const e = Math.min(1, Math.hypot(gx, gy) * 2.2 + Math.hypot(ax, ay) * 1.4); o.data[i * 4] = o.data[i * 4 + 1] = o.data[i * 4 + 2] = 255; o.data[i * 4 + 3] = Math.round(e * 255); }
  return PNG.sync.write(o);
}

// Wo hat sich das Rad durch diesen Schritt sichtbar verändert? Dichteste Stelle der Änderung -> Marker + Zoom genau aufs Bauteil.
function aenderung(pngA, pngB) {
  const a = PNG.sync.read(pngA), b = PNG.sync.read(pngB); if (a.width !== b.width || a.height !== b.height) return null;
  const w = a.width, h = a.height, G = 32, gw = Math.ceil(w / G), gh = Math.ceil(h / G), zelle = new Float32Array(gw * gh); let n = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4;
    const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) + 2 * Math.abs(a.data[i + 3] - b.data[i + 3]);
    if (d > 90) { zelle[Math.floor(y / G) * gw + Math.floor(x / G)]++; n++; } }
  if (n < 40) return null; // nichts Sichtbares geändert
  // dichteste Stelle (3x3 Zellen), dann Schwerpunkt der Änderung im Umkreis
  let best = -1, bi = 0; for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = gy + dy, xx = gx + dx; if (yy >= 0 && xx >= 0 && yy < gh && xx < gw) s += zelle[yy * gw + xx]; } if (s > best) { best = s; bi = gy * gw + gx; } }
  const cx0 = (bi % gw + .5) * G, cy0 = (Math.floor(bi / gw) + .5) * G, R = w * .09;
  let sx = 0, sy = 0, c = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const z = zelle[gy * gw + gx]; if (!z) continue; const mx = (gx + .5) * G, my = (gy + .5) * G; if (Math.hypot(mx - cx0, my - cy0) > R) continue;
    sx += mx * z; sy += my * z; c += z; x0 = Math.min(x0, mx - G / 2); x1 = Math.max(x1, mx + G / 2); y0 = Math.min(y0, my - G / 2); y1 = Math.max(y1, my + G / 2); }
  return { u: sx / c / w, v: sy / c / h, gr: Math.max((x1 - x0) / w, (y1 - y0) / h * .62), n };
}

function srtZeit(s) { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, se = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(se).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; }

async function erstelle({ veloId, treiber, renderer, ffmpeg, modellDir, ausgabeDir, melde = () => {}, fps = 30, sprecherCfg = null }) {
  const t0 = Date.now(); const schritt = (p, txt) => melde({ p, txt });
  // 1) Auslese
  schritt(0.02, 'Lese Konfiguration bei VELO DE VILLE …');
  const konf = await auslesen(treiber, veloId, txt => schritt(0.05, txt));
  const job = path.join(ausgabeDir, konf.veloId); const arbeit = path.join(job, 'arbeit'); const bd = path.join(arbeit, 'bilder');
  fs.mkdirSync(bd, { recursive: true });
  fs.writeFileSync(path.join(arbeit, 'konfiguration.json'), JSON.stringify({ ...konf, renders: konf.renders.map(r => ({ w: r.w, h: r.h, boxen: r.boxen, diff: r.diff })), endRender: undefined }, null, 1));

  // 2) KI-Schärfung (gleiche Bilder nur einmal)
  const gesehen = new Map(); const n = konf.renders.length;
  for (let i = 0; i < n; i++) {
    const buf = Buffer.from(konf.renders[i].png.split(',')[1], 'base64'); const h = crypto.createHash('md5').update(buf).digest('hex');
    const ziel = path.join(bd, `b${String(i).padStart(2, '0')}x.png`);
    if (gesehen.has(h)) { fs.copyFileSync(gesehen.get(h), ziel); continue; }
    const cache = path.join(bd, 'cache-' + h + '.png'); // schon geschärft (z. B. nach Abbruch)
    if (fs.existsSync(cache)) { fs.copyFileSync(cache, ziel); gesehen.set(h, ziel); if (i === 0) fs.writeFileSync(path.join(bd, 'line0.png'), kontur(buf)); if (i === n - 1) fs.writeFileSync(path.join(bd, 'line1.png'), kontur(buf)); continue; }
    schritt(0.08 + 0.42 * i / n, `Schärfe Rad-Bild ${i + 1} von ${n} (KI) …`);
    if (process.env.SCHNELL) { fs.writeFileSync(ziel, buf); gesehen.set(h, ziel); if (i === 0) fs.writeFileSync(path.join(bd, 'line0.png'), kontur(buf)); if (i === n - 1) fs.writeFileSync(path.join(bd, 'line1.png'), kontur(buf)); continue; }
    const r = await schaerfe(buf, modellDir, p => schritt(0.08 + 0.42 * (i + p) / n, `Schärfe Rad-Bild ${i + 1} von ${n} (KI) … ${Math.round(p * 100)} %`));
    fs.writeFileSync(ziel, r.png); fs.copyFileSync(ziel, cache); gesehen.set(h, ziel);
    if (i === 0) fs.writeFileSync(path.join(bd, 'line0.png'), kontur(buf));
    if (i === n - 1) fs.writeFileSync(path.join(bd, 'line1.png'), kontur(buf));
  }
  if (!fs.existsSync(path.join(bd, 'line1.png'))) fs.copyFileSync(path.join(bd, 'line0.png'), path.join(bd, 'line1.png'));

  // 3) Drehbuch + Sprecher (Zeiten richten sich nach der Sprechlänge)
  schritt(0.52, 'Schreibe Drehbuch und spreche Texte ein …');
  for (let i = 1; i < konf.renders.length; i++) { try { konf.renders[i].diff = aenderung(Buffer.from(konf.renders[i - 1].png.split(',')[1], 'base64'), Buffer.from(konf.renders[i].png.split(',')[1], 'base64')); } catch (_) {} }
  const { film, sprecher } = baue(konf);
  // Reihenfolge: Gemini 3.8 (Standard, ganzer Text in einer Anfrage) -> Google Chirp 3 HD -> Offline-Stimme – nie gemischt in einem Film.
  let quelle = 'offline'; const warnSprecher = [];
  const gem = sprecherCfg && sprecherCfg.gemini;
  if (gem && gem.schluessel && istGemini(gem.stimme)) {
    try {
      schritt(0.53, 'Sprecher (Gemini-Stimme): ganzer Text in einem Durchgang …');
      const auf = await sprichGeminiAlle(sprecher.map(s => s.text), { ...gem, modellDir });
      sprecher.forEach((s, i) => { s.audio = auf[i]; s.dauer = auf[i].dauer; });
      quelle = 'gemini';
    } catch (e) { warnSprecher.push('Gemini-Stimme nicht verfügbar (' + String(e.message).slice(0, 120) + '), ' + (sprecherCfg.schluessel ? 'Google-Studio-Stimme' : 'Offline-Stimme') + ' verwendet.'); for (const s of sprecher) delete s.audio; }
  }
  if (quelle === 'offline' && sprecherCfg && sprecherCfg.schluessel) {
    try {
      const gesamt = sprecher.reduce((n, s) => n + s.text.length, 0);
      if (sprecherCfg.zaehlerDatei) { const { zaehlerLesen, GRENZE } = require('./tts-google'); if (zaehlerLesen(sprecherCfg.zaehlerDatei).zeichen + gesamt * 1.2 > GRENZE) { const e = new Error('Gratiskontingent dieses Monats fast aufgebraucht – Offline-Stimme'); e.kontingent = true; throw e; } }
      for (let i = 0; i < sprecher.length; i++) { const s = sprecher[i]; const a = await sprichGoogle(s.text, sprecherCfg); s.audio = a; s.dauer = a.dauer; schritt(0.52 + 0.08 * i / sprecher.length, `Sprecher (Studio-Stimme): Abschnitt ${i + 1} von ${sprecher.length}`); }
      quelle = 'google';
    } catch (e) { warnSprecher.push('Studio-Stimme nicht verfügbar (' + e.message.slice(0, 120) + '), Offline-Stimme verwendet.'); for (const s of sprecher) delete s.audio; }
  }
  if (quelle === 'offline') for (let i = 0; i < sprecher.length; i++) { const s = sprecher[i]; const a = await sprich(s.text, modellDir); s.audio = a; s.dauer = a.dauer; schritt(0.52 + 0.08 * i / sprecher.length, `Sprecher: Satz ${i + 1} von ${sprecher.length}`); }
  const find = f => sprecher.find(f);
  film.zeiten = {
    intro: Math.max(8, (find(s => s.anker.typ === 'intro').dauer || 0) + 2.8),
    model: Math.max(10.5, (find(s => s.anker.typ === 'model').dauer || 0) + 1.5),
    motor: 12, summary: Math.max(11, (find(s => s.anker.typ === 'summary').dauer || 0) + 2.5), outro: Math.max(9, (find(s => s.anker.typ === 'outro').dauer || 0) + 3)
  };
  const mot = find(s => s.anker.typ === 'motor'); film.zeiten.motor = Math.min(20, Math.max(10, (mot ? mot.dauer : 0) + 5)); // ein Motor: kurz und klar
  for (const tb of film.tabs) {
    const h = find(s => s.anker.typ === 'head' && s.anker.id === tb.id); tb.headDauer = Math.max(5.2, (h ? h.dauer : 0) + 1.4);
    for (const c of tb.clicks) { const v = find(s => s.anker.typ === 'cap' && s.anker.q === c.q && !s.vergeben); if (v) { v.vergeben = true; c.dauer = Math.max(3.0, v.dauer + 0.7); } }
  }
  const filmDir = path.join(__dirname, 'film');
  // Echtes Bosch-Display für die Display-Karte (Foto von bosch-ebike.com, zwischengespeichert; sonst schematisch)
  { const dc = film.tabs.flatMap(tb => tb.clicks).find(c => c.q === 'DISPLAY' && c.cap);
    if (dc) try { const f = await displayFoto(dc.cap, { cacheDir: path.join(ausgabeDir, '.displays'), schaerfe, modellDir });
      if (f) { fs.writeFileSync(path.join(bd, 'display.png'), f.png); film.displayFoto = 'display.png'; } } catch (e) { warnSprecher.push('Display-Foto nicht geladen (' + String(e.message).slice(0, 80) + '), schematische Darstellung verwendet.'); } }
  fs.writeFileSync(path.join(arbeit, 'daten.js'), 'window.VDV = ' + JSON.stringify(film) + ';');

  // 4) Engine öffnen, echte Zeitpunkte holen
  schritt(0.61, 'Berechne Zeitplan …');
  const seite = await renderer.oeffne({ filmDir, arbeit, w: 1920, h: 1080, skala: process.env.HD ? 1 : 2 }); // 4K (3840×2160)
  const info = await seite.info();
  const sc = k => info.scenes.find(s => s.kind === k);
  const stimme = []; let capIdx = 0; const caps = info.ev.caps;
  for (const s of sprecher) {
    let t = null; const a = s.anker;
    if (a.typ === 'intro') t = sc('intro').t0 + 1.2; else if (a.typ === 'model') t = sc('model').t0 + 0.4; else if (a.typ === 'motor') t = sc('motor').t0 + 0.6;
    else if (a.typ === 'summary') t = sc('summary').t0 + 0.8; else if (a.typ === 'outro') t = sc('outro').t0 + 0.6;
    else if (a.typ === 'head') { const ti = film.tabs.findIndex(x => x.id === a.id); const hh = info.ev.heads.find(x => x.ti === ti); t = hh ? hh.t + 0.45 : null; }
    else if (a.typ === 'cap') { const c = caps[capIdx++]; t = c ? c.t + 0.05 : null; }
    if (t != null) stimme.push({ t, samples: s.audio.samples, sr: s.audio.sr, text: s.audio.text, anzeige: s.text, dauer: s.dauer });
  }
  // 5) Ton
  schritt(0.63, 'Mische Musik, Sounds und Sprecher …');
  const wav = mische({ T: info.TOTAL, ev: info.ev, szenen: { motor: sc('motor').t0, tab: (info.scenes.find(s => s.kind === 'tab') || sc('summary')).t0, outro: sc('outro').t0 }, stimme });
  const wavPfad = path.join(arbeit, 'ton.wav'); fs.writeFileSync(wavPfad, wav);
  stimme.sort((a, b) => a.t - b.t);
  fs.writeFileSync(path.join(job, `${konf.veloId}_Untertitel.srt`), stimme.map((s, i) => `${i + 1}\n${srtZeit(s.t)} --> ${srtZeit(s.t + s.dauer)}\n${s.anzeige}\n`).join('\n'));

  if (process.env.STANDBILDER) { for (const t of process.env.STANDBILDER.split(',')) fs.writeFileSync(path.join(arbeit, `stand_${t}.jpg`), await seite.bild(+t)); await seite.schliessen(); return { arbeit, info: { T: info.TOTAL, scenes: info.scenes } }; }
  // 6) Bilder rendern -> ffmpeg
  const name = `${konf.modell.replace(/[^\w-]+/g, '-')}_${konf.veloId}.mp4`; const ziel = path.join(job, name);
  const N = Math.round((process.env.KURZ ? Math.min(info.TOTAL, +process.env.KURZ) : info.TOTAL) * fps);
  const ff = spawn(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-i', wavPfad,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=-1,-1', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level:v', '5.1',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', ziel], { stdio: ['pipe', 'ignore', 'pipe'] });
  let fehler = ''; ff.stderr.on('data', d => { fehler += d; });
  const fertig = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('Video-Kodierung fehlgeschlagen: ' + fehler.slice(-400)))));
  for (let i = 0; i < N; i++) {
    const jpg = await seite.bild(i / fps);
    if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 0) schritt(0.65 + 0.34 * i / N, `Rendere Film … ${Math.round(100 * i / N)} %`);
  }
  ff.stdin.end(); await fertig; await seite.schliessen();
  schritt(1, `Fertig in ${Math.round((Date.now() - t0) / 60000)} Min.`);
  return { video: ziel, ordner: job, dauer: info.TOTAL, warn: [...(konf.warn || []), ...warnSprecher], preis: film.finalPrice, modell: konf.modell, sprecher: quelle };
}

module.exports = { erstelle };
