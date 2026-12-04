'use strict';
// Sprecher über Google Gemini 3.8 TTS (Tiry 04.12.2026: Standard-Stimme „de-de-csagent-3“).
// Der GANZE Film-Text geht in EINER Anfrage durch (Gratis-Stufe: 10 Anfragen/Tag, 3/Minute) –
// danach wird die Aufnahme an den Sprechpausen wieder in die Abschnitte geteilt.
const fs = require('fs');
const https = require('https');
const { sprechtext } = require('./aussprache');

const STIL = 'warm, friendly and professional, natural and relaxed like a local bike shop owner talking personally to a regular customer, ' +
  'with an audible smile, calm unhurried pace, not like an advertisement; difficult words like Velo-ID spoken casually and fluently';
const MODELLE = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']; // Lite hat ein eigenes Tageskontingent
const TAGESGRENZE = 10;

// Deutsche Gemini-Stimmen (Google-Stimmenbibliothek), Favoriten von Tiry zuerst
const STIMMEN_GEMINI = [
  ['de-de-csagent-3', 'G4 · nahbar, 65 J. (Standard)'], ['de-de-advisor-6', 'G5 · warm, 30 J.'],
  ['de-de-storyteller-3', 'Erzähler, 51 J.'], ['de-de-advisor-10', 'Berater, 46 J.'], ['de-de-assistant-6', 'Werbesprecher, 38 J.'],
  ['de-de-training-4', 'Werbesprecher, 42 J.'], ['de-de-tutor-6', 'Podcaster, 35 J.'], ['de-de-concierge-7', 'entspannt, 40 J.'],
  ['de-de-csagent-5', 'ruhig, 65 J.'], ['de-de-storyteller-8', 'Erzähler, 60 J.']
];
const STANDARD = 'de-de-csagent-3';
const istGemini = s => typeof s === 'string' && STIMMEN_GEMINI.some(([id]) => id === s);

function zaehlerLesen(datei) { const t = new Date().toISOString().slice(0, 10); try { const z = JSON.parse(fs.readFileSync(datei, 'utf8')); return z.tag === t ? z : { tag: t, anfragen: 0 }; } catch (_) { return { tag: t, anfragen: 0 }; } }
function zaehlerPlus(datei) { if (!datei) return; const z = zaehlerLesen(datei); z.anfragen++; try { fs.writeFileSync(datei, JSON.stringify(z)); } catch (_) {} }

function post(body, schluessel) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  if (schluessel === 'proxy') { // nur Entwicklung im Container: Proxy fügt dort den Schlüssel ein
    const { execFileSync } = require('child_process');
    return Promise.resolve(JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Content-Type: application/json', '--data-binary', '@-', url], { input: JSON.stringify(body), maxBuffer: 256 << 20 }).toString()));
  }
  return new Promise((res, rej) => { const u = new URL(url);
    const r = https.request({ hostname: u.hostname, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': schluessel }, timeout: 180000 }, rs => {
      let d = ''; rs.setEncoding('utf8'); rs.on('data', c => { d += c; }); rs.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(new Error('Gemini: ' + rs.statusCode + ' ' + d.slice(0, 200))); } }); });
    r.on('error', rej); r.on('timeout', () => r.destroy(new Error('Gemini antwortet nicht'))); r.end(JSON.stringify(body)); });
}

function wavZuFloat(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF') { const n = buf.length >> 1, s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = buf.readInt16LE(i * 2) / 32768; return { samples: s, sr: 24000 }; }
  let o = 12, sr = 24000, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), len = buf.readUInt32LE(o + 4);
    if (id === 'fmt ') sr = buf.readUInt32LE(o + 12); if (id === 'data') { data = buf.subarray(o + 8, Math.min(buf.length, o + 8 + len)); break; } o += 8 + len; }
  if (!data) throw new Error('Leere Sprachantwort');
  const n = data.length >> 1, s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = data.readInt16LE(i * 2) / 32768; return { samples: s, sr };
}

// Pausen finden (Abschnitte von 20 ms unter der Ruheschwelle)
function pausen(samples, sr, minDauer = 0.22) {
  const f = Math.round(sr * 0.02), out = []; let start = -1;
  for (let i = 0, k = 0; i + f <= samples.length; i += f, k++) {
    let q = 0; for (let j = i; j < i + f; j++) q += samples[j] * samples[j]; const leise = Math.sqrt(q / f) < 0.01;
    if (leise && start < 0) start = k; if (!leise && start >= 0) { if ((k - start) * 0.02 >= minDauer) out.push({ t: (start + (k - start) / 2) * 0.02, a: start * 0.02, e: k * 0.02, d: (k - start) * 0.02 }); start = -1; }
  }
  return out;
}

// Aufnahme in n Abschnitte teilen: wählt n-1 Pausen, die lang sind UND nahe an der erwarteten Stelle (Textlänge) liegen.
function teile(samples, sr, laengen) {
  const n = laengen.length; if (n === 1) return [{ a: 0, e: samples.length / sr }];
  const T = samples.length / sr, G = pausen(samples, sr), gesamt = laengen.reduce((x, y) => x + y, 0);
  if (G.length < n - 1) throw new Error('Sprecher-Aufnahme lässt sich nicht teilen');
  const erw = []; let c = 0; for (let k = 0; k < n - 1; k++) { c += laengen[k]; erw.push(c / gesamt * T); }
  const kost = (k, g) => { const x = (G[g].t - erw[k]) / T * 12; return x * x - G[g].d * 1.6; };
  const INF = 1e18, D = Array.from({ length: n - 1 }, () => new Float64Array(G.length).fill(INF)), V = Array.from({ length: n - 1 }, () => new Int32Array(G.length).fill(-1));
  for (let g = 0; g < G.length; g++) D[0][g] = kost(0, g);
  for (let k = 1; k < n - 1; k++) { let best = INF, bi = -1;
    for (let g = 0; g < G.length; g++) { if (g > 0 && D[k - 1][g - 1] < best) { best = D[k - 1][g - 1]; bi = g - 1; } if (bi >= 0) { D[k][g] = best + kost(k, g); V[k][g] = bi; } } }
  let g = -1, b = INF; for (let i = 0; i < G.length; i++) if (D[n - 2][i] < b) { b = D[n - 2][i]; g = i; }
  if (g < 0) throw new Error('Sprecher-Aufnahme lässt sich nicht teilen');
  const wahl = []; for (let k = n - 2; k >= 0; k--) { wahl.unshift(G[g]); g = V[k][g]; }
  const grenzen = [{ a: 0 }]; for (const p of wahl) { grenzen[grenzen.length - 1].e = p.a + 0.04; grenzen.push({ a: Math.max(0, p.e - 0.04) }); } grenzen[grenzen.length - 1].e = T;
  // Plausibel? Sprechtempo jedes Abschnitts darf nicht völlig aus der Reihe fallen
  const tempo = gesamt / T; for (let k = 0; k < n; k++) { const r = laengen[k] / Math.max(0.2, grenzen[k].e - grenzen[k].a) / tempo; if (r < 0.35 || r > 2.8) throw new Error('Sprecher-Aufnahme passt nicht zu den Abschnitten'); }
  return grenzen;
}

function zuschneiden(samples, sr) {
  let a = 0; while (a < samples.length && Math.abs(samples[a]) < 0.002) a++; let e = samples.length; while (e > a && Math.abs(samples[e - 1]) < 0.002) e--;
  return samples.slice(Math.max(0, a - Math.round(sr * 0.03)), Math.min(samples.length, e + Math.round(sr * 0.06)));
}

// texte: Anzeige-Texte der Abschnitte -> [{ samples, sr, dauer, text, quelle }]
// Genaues Teilen: dieselben Abschnitte mit der Offline-Stimme sprechen (Vorlage mit bekannten Grenzen),
// beide Aufnahmen per DTW abgleichen und jede Grenze in die nächste echte Sprechpause legen.
async function teileMitVorlage(samples, sr, texte, modellDir) {
  const { sprich } = require('./tts'); const { abgleich } = require('./abgleich');
  const teile_ = [], grV = []; let srV = 22050, t = 0, PAUSE = 0.6;
  for (const x of texte) { const a = await sprich(x, modellDir); srV = a.sr; teile_.push(a.samples, new Float32Array(Math.round(srV * PAUSE))); t += a.samples.length / srV + PAUSE; grV.push(t - PAUSE / 2); }
  grV.pop(); const v = new Float32Array(teile_.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of teile_) { v.set(x, o); o += x.length; }
  const T = samples.length / sr, roh = abgleich(v, srV, samples, sr, grV), G = pausen(samples, sr, 0.12);
  const grenzen = [{ a: 0 }]; let vorher = 0;
  for (const x of roh) { let best = null; for (const p of G) { const d = Math.abs(p.t - x); if (d < 1.0 && p.a > vorher && (!best || d < best.d)) best = { p, d }; }
    const a = best ? best.p.a : Math.max(vorher, x - 0.1), e = best ? best.p.e : Math.max(vorher, x + 0.1);
    grenzen[grenzen.length - 1].e = Math.min(T, a + 0.04); grenzen.push({ a: Math.max(0, e - 0.04) }); vorher = e; }
  grenzen[grenzen.length - 1].e = T;
  for (const g of grenzen) if (!(g.e - g.a > 0.3)) throw new Error('Sprecher-Aufnahme passt nicht zu den Abschnitten');
  return grenzen;
}

async function sprichGeminiAlle(texte, { schluessel, stimme = STANDARD, zaehlerDatei, stil = STIL, modellDir }) {
  if (!schluessel) throw new Error('Kein Gemini-Schlüssel');
  if (zaehlerDatei && zaehlerLesen(zaehlerDatei).anfragen >= TAGESGRENZE * MODELLE.length) { const e = new Error('Gemini-Tageskontingent aufgebraucht'); e.kontingent = true; throw e; }
  const klar = texte.map(t => sprechtext(t, 'gemini'));
  const text = klar.join(' <long pause> ');
  let j = null, letzter = '';
  for (const model of MODELLE) {
    j = await post({ model, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: stil }] }] }], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice: stimme }] } }, schluessel);
    zaehlerPlus(zaehlerDatei);
    if (!j.error) break; letzter = (j.error.code || '') + ' ' + String(j.error.message || '').slice(0, 160);
    if (!/429|too_many|RESOURCE_EXHAUSTED|quota|rate/i.test(letzter)) break; j = null;
  }
  if (!j || j.error) throw new Error('Gemini: ' + letzter);
  let daten = null; for (const s of j.steps || []) for (const c of s.content || []) if (c.data) daten = c.data;
  if (!daten) throw new Error('Gemini lieferte keine Aufnahme');
  const { samples, sr } = wavZuFloat(Buffer.from(daten, 'base64'));
  let grenzen; try { grenzen = modellDir && texte.length > 1 ? await teileMitVorlage(samples, sr, texte, modellDir) : teile(samples, sr, klar.map(t => t.length)); }
  catch (e) { try { fs.writeFileSync(require('path').join(require('os').tmpdir(), 'velo-film-gemini-roh.wav'), require('./tts').wav(samples, sr)); } catch (_) {}
    throw new Error(e.message + ` (${Math.round(samples.length / sr)} s Aufnahme für ${klar.join(' ').length} Zeichen)`); }
  return grenzen.map((g, i) => { const s = zuschneiden(samples.subarray(Math.round(g.a * sr), Math.round(g.e * sr)), sr); return { samples: s, sr, dauer: s.length / sr, text: klar[i], quelle: 'gemini' }; });
}

module.exports = { sprichGeminiAlle, teile, teileMitVorlage, pausen, istGemini, STIMMEN_GEMINI, STANDARD, STIL, zaehlerLesen, TAGESGRENZE };
