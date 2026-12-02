'use strict';
// Sprecher komplett lokal: Text -> Aussprache-Normalisierung -> eSpeak-NG-Phoneme (WASM) -> Piper-Stimme (ONNX) -> WAV.
// Keine Online-Dienste, keine Kosten.
const fs = require('fs');
const path = require('path');
const ort = require('onnxruntime-node');
let esp = null;
const { sprechtext } = require('./aussprache');

let sess = null, cfg = null;
async function laden(modellDir) {
  if (!esp) { const m = await (await import('@echogarden/espeak-ng-emscripten')).default(); esp = new m.eSpeakNGWorker(); esp.set_voice('de'); }
  if (sess) return;
  const p = path.join(modellDir, 'de_DE-thorsten-high.onnx');
  cfg = JSON.parse(fs.readFileSync(p + '.json', 'utf8'));
  sess = await ort.InferenceSession.create(p, { executionProviders: ['cpu'], graphOptimizationLevel: 'all' });
}

function ids(phonemString) {
  const m = cfg.phoneme_id_map; const out = [...m['^'], ...m['_'], ...m[' '], ...m['_']];
  for (const ch of Array.from(phonemString.normalize('NFD'))) { const id = m[ch]; if (!id) continue; out.push(...id, ...m['_']); }
  out.push(...m['$']); return out;
}

// Ein Satz -> Float32Array (22050 Hz)
async function satz(text, tempo = 1.0) {
  const r = esp.synthesize_ipa(text); if (r.code !== 0) throw new Error('Aussprache fehlgeschlagen: ' + text);
  const ph = r.ipa.replace(/\([a-z-]+\)/g, '').replace(/_/g, '').trim().replace(/\n+/g, ', ') + (/[?]$/.test(text) ? '?' : /!$/.test(text) ? '!' : '.');
  const seq = ids(ph);
  const feeds = {
    input: new ort.Tensor('int64', BigInt64Array.from(seq.map(BigInt)), [1, seq.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(seq.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([0.5, 1.0 / tempo * 1.04, 0.7]), [3])
  };
  const out = await sess.run(feeds);
  return out[Object.keys(out)[0]].data;
}

// Ganzer Sprechtext (mehrere Sätze) -> { samples, sr, dauer }
async function sprich(text, modellDir, opts = {}) {
  await laden(modellDir);
  const sr = cfg.audio.sample_rate; const klar = sprechtext(text);
  const saetze = klar.split(/(?<=[.!?:])\s+/).filter(s => s.trim());
  const teile = []; let n = 0;
  for (const s of saetze) {
    const a = await satz(s, opts.tempo || 1.0); teile.push(a); n += a.length;
    const pause = Math.round(sr * (/[:]$/.test(s) ? 0.18 : 0.32)); teile.push(new Float32Array(pause)); n += pause;
  }
  const samples = new Float32Array(n); let o = 0; for (const t of teile) { samples.set(t, o); o += t.length; }
  // Stille am Ende kürzen
  let e = samples.length; while (e > 0 && Math.abs(samples[e - 1]) < 0.002) e--;
  const s2 = samples.subarray(0, Math.min(samples.length, e + Math.round(sr * 0.05)));
  return { samples: s2, sr, dauer: s2.length / sr, text: klar };
}

function wav(samples, sr) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);
  return b;
}

module.exports = { sprich, wav, laden };
