'use strict';
// Musik + Sounddesign + Sprecher mischen. Alles selbst erzeugt (keine Fremdlizenzen, keine Kosten).
// Eingang: Ereignisse der Film-Engine + Sprecher-Stücke mit Startzeit. Ausgang: 48-kHz-Stereo-WAV.
const SR = 48000;

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const R = rng(7); const noise = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = R() * 2 - 1; return a; };
const nf = m => 440 * Math.pow(2, (m - 69) / 12);

// Biquad-Filter (RBJ)
function biquad(x, typ, f0, q = 0.707) {
  const w = 2 * Math.PI * f0 / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q); let b0, b1, b2, a0, a1, a2;
  if (typ === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; } else if (typ === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; } else { b0 = al; b1 = 0; b2 = -al; }
  a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const bp = (x, lo, hi) => biquad(biquad(x, 'hp', lo), 'lp', hi);

function put(buf, t, sig, gain = 1, pan = 0) {
  const i0 = Math.round(t * SR); if (i0 < 0) return; const n = buf.L.length; const l = Math.sqrt(0.5 * (1 - pan)), r = Math.sqrt(0.5 * (1 + pan));
  for (let k = 0; k < sig.length && i0 + k < n; k++) { buf.L[i0 + k] += sig[k] * gain * l; buf.R[i0 + k] += sig[k] * gain * r; }
}
const env = (n, d) => { const e = new Float32Array(n); for (let i = 0; i < n; i++) e[i] = Math.exp(-i / (d * SR)); return e; };

// ---- Klänge ----
function tick(f = 2600, d = 0.018, g = 0.25) { const n = Math.round(0.06 * SR), o = new Float32Array(n), nz = bp(noise(n), 2000, 9000);
  for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / d) + nz[i] * Math.exp(-t / 0.004) * 0.5) * g; } return o; }
function mech(g = 0.4) { const n = Math.round(0.25 * SR), o = new Float32Array(n), nz = bp(noise(n), 600, 3500);
  for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (nz[i] * Math.exp(-t / 0.012) + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t / 0.03) * 0.6); }
  const d = Math.round(0.035 * SR); for (let i = n - 1; i >= d; i--) o[i] += o[i - d] * 0.55; for (let i = 0; i < n; i++) o[i] *= g; return o; }
function whoosh(d = 0.7, lo = 300, hi = 5000, g = 0.18) { const n = Math.round(d * SR), x = noise(n), o = new Float32Array(n), st = 24;
  for (let k = 0; k < st; k++) { const a = Math.floor(k * n / st), b = Math.floor((k + 1) * n / st), fc = lo + (hi - lo) * Math.sin(Math.PI * (k + 0.5) / st);
    const seg = bp(x.subarray(Math.max(0, a - 400), b), fc * 0.7, fc * 1.3); for (let i = a; i < b; i++) o[i] = seg[i - Math.max(0, a - 400)]; }
  for (let i = 0; i < n; i++) o[i] *= Math.pow(Math.sin(Math.PI * i / n), 2) * g; return o; }
function hum(d = 2.2, g = 0.16) { const n = Math.round(d * SR), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; const f = 90 + 140 * (1 - Math.exp(-t / 0.5)); ph += 2 * Math.PI * f / SR;
    o[i] = (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.15 * Math.sin(5 * ph)) * Math.min(1, t / 0.3) * Math.min(1, (d - t) / 0.8) * g; } return o; }
function thump(g = 0.5) { const n = Math.round(0.5 * SR), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (40 + 60 * Math.exp(-t / 0.05)) / SR; o[i] = Math.sin(ph) * Math.exp(-t / 0.18) * g; } return o; }
function ratchet(d = 2.0, g = 0.12) { const n = Math.round(d * SR), o = new Float32Array(n); let tt = 0;
  while (tt < d - 0.02) { const c = tick(3200 + R() * 600, 0.004, 1), i0 = Math.round(tt * SR); for (let k = 0; k < 960 && i0 + k < n; k++) o[i0 + k] += c[k]; tt += 1 / (30 * Math.exp(-tt / 1.2) + 6); }
  for (let i = 0; i < n; i++) o[i] *= Math.min(1, (d - i / SR) / 0.5) * g; return o; }
function swell(d = 2.6, g = 0.22) { const n = Math.round(d * SR), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (const m of [69, 76, 81, 88]) s += Math.sin(2 * Math.PI * nf(m) * t + Math.sin(2 * Math.PI * 5 * t) * 0.3);
    o[i] = s / 4 * Math.pow(t / d, 1.5) * Math.exp(-Math.max(0, t - d * 0.8) / 0.2) * g; } return o; }

// ---- Musik (100 BPM, A-Moll: Am(add9) F C G) ----
function musik(buf, T, sc) {
  const beat = 0.6, bar = 2.4; const chords = [[57, 60, 64, 71], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]];
  const tMotor = sc.motor, tCfg = sc.tab, tOut = sc.outro;
  for (let k = 0, tb = 0; tb < T; k++, tb += bar) {
    const ch = chords[k % 4]; const n = Math.round((bar + 0.6) * SR); let pad = new Float32Array(n);
    for (const m of ch) for (const det of [-0.07, 0.07]) { const f = nf(m) * Math.pow(2, det / 12); for (let i = 0; i < n; i++) pad[i] += ((i / SR * f) % 1) * 2 - 1; }
    pad = biquad(biquad(pad, 'lp', 900), 'lp', 900);
    for (let i = 0; i < n; i++) { const t = i / SR; pad[i] *= 0.035 * Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (bar + 0.6 - t) / 0.6)); }
    let lvl = tb < tMotor ? 0.55 : tb < tCfg ? 0.8 : 1.0; if (tb > tOut) lvl *= Math.max(0, 1 - (tb - tOut) / 8);
    put(buf, tb, pad, lvl, k % 2 ? -0.2 : 0.2);
    if (tb >= tMotor - 0.01) { const nb = Math.round(bar * SR), b = new Float32Array(nb); for (let i = 0; i < nb; i++) { const t = i / SR; b[i] = Math.sin(2 * Math.PI * nf(ch[0] - 24) * t) * 0.16 * Math.min(1, t / 0.05) * Math.exp(-t / 2.2); } put(buf, tb, b, tb < tOut ? 1 : 0.6); }
    if (tb >= tCfg - bar && tb < tOut + bar) for (let i = 0; i < 16; i++) {
      const m = ch[[0, 1, 2, 3, 2, 1, 3, 2][i % 8]] + (i % 4 === 3 ? 12 : 0) + 12, f = nf(m), np = Math.round(0.35 * SR), pl = new Float32Array(np);
      for (let j = 0; j < np; j++) { const t = j / SR, s = Math.sin(2 * Math.PI * f * t); pl[j] = (Math.sign(s) * 0.3 + s) * Math.exp(-t / 0.09) * 0.045; }
      put(buf, tb + i * beat / 4, biquad(pl, 'lp', 5000), 0.85, i % 2 ? 0.35 : -0.35);
    }
    if (tb >= tCfg && tb < tOut) for (let i = 0; i < 4; i++) { put(buf, tb + i * beat, thump(0.42).subarray(0, Math.round(0.4 * SR)));
      const h = bp(noise(Math.round(0.05 * SR)), 7000, 14000); for (let j = 0; j < h.length; j++) h[j] *= Math.exp(-j / (0.012 * SR)) * 0.05; put(buf, tb + i * beat + beat / 2, h, 1, 0.3); }
  }
}

function mische({ T, ev, szenen, stimme }) {
  const N = Math.round((T + 1) * SR); const mus = { L: new Float32Array(N), R: new Float32Array(N) }, fx = { L: new Float32Array(N), R: new Float32Array(N) }, vo = { L: new Float32Array(N), R: new Float32Array(N) };
  musik(mus, T, szenen);
  for (const e of ev.sfx) { const t = e.t;
    if (e.k === 'tick') put(fx, t, tick(), 0.8, 0.25); else if (e.k === 'hover') put(fx, t, tick(1800, 0.01, 0.1), 1, 0.25);
    else if (e.k === 'select') { put(fx, t, tick(3000, 0.02, 0.3), 1, 0.25); put(fx, t + 0.01, mech(0.28)); }
    else if (e.k === 'build') { put(fx, t - 0.05, whoosh(0.8, 400, 6000, 0.12), 1, -0.2); put(fx, t + 0.55, mech(0.22), 1, -0.1); }
    else if (e.k === 'color') { put(fx, t - 0.4, swell(2.6, 0.2)); put(fx, t, whoosh(1.4, 200, 4000, 0.16), 1, -0.2); }
    else if (e.k === 'tab') put(fx, t, whoosh(0.45, 800, 3000, 0.06), 1, 0.1);
    else if (e.k === 'rise') for (let i = 0; i < 4; i++) put(fx, t + 4.0 + i * 0.22, thump(0.3), 1, -0.5 + i * 0.33);
    else if (e.k === 'hum') put(fx, t - 0.2, hum(2.4, 0.14)); else if (e.k === 'ui') put(fx, t, whoosh(0.9, 300, 2500, 0.1), 1, 0.5);
    else if (e.k === 'scan') put(fx, t + 0.3, whoosh(3.2, 600, 7000, 0.07)); else if (e.k === 'free') put(fx, t + 0.2, ratchet(2.2, 0.1), 1, 0.1);
    else if (e.k === 'sum') put(fx, t, swell(2.0, 0.12)); }
  if (ev.beam) put(fx, ev.beam, mech(0.3));
  // Stimme (22,05 kHz -> 48 kHz linear)
  for (const s of stimme) { const f = s.sr / SR, n = Math.floor(s.samples.length / f), o = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = i * f, a = Math.floor(p), b = Math.min(s.samples.length - 1, a + 1); o[i] = s.samples[a] * (1 - (p - a)) + s.samples[b] * (p - a); }
    put(vo, s.t, o, 1.0, 0); }
  // Ducking: Musik unter Stimme und Effekten absenken
  const out = { L: new Float32Array(N), R: new Float32Array(N) }; let ev1 = 0, ev2 = 0; const a1 = Math.exp(-1 / (0.15 * SR)), a2 = Math.exp(-1 / (0.25 * SR));
  for (let i = 0; i < N; i++) { const f = Math.max(Math.abs(fx.L[i]), Math.abs(fx.R[i])), v = Math.abs(vo.L[i]);
    ev1 = f > ev1 ? f : ev1 * a1; ev2 = v > ev2 ? v : ev2 * a2;
    const duck = (1 - Math.min(0.45, ev1 * 1.6)) * (1 - Math.min(0.6, ev2 * 6));
    out.L[i] = mus.L[i] * duck * 0.9 + fx.L[i] + vo.L[i] * 0.95; out.R[i] = mus.R[i] * duck * 0.9 + fx.R[i] + vo.R[i] * 0.95; }
  // Ende ausblenden, Spitze normieren
  const end = Math.round(T * SR), fl = SR; let pk = 1e-6;
  for (let i = 0; i < N; i++) { const g = i >= end ? 0 : i > end - fl ? (end - i) / fl : 1; out.L[i] *= g; out.R[i] *= g; pk = Math.max(pk, Math.abs(out.L[i]), Math.abs(out.R[i])); }
  const norm = 0.84 / pk; const b = Buffer.alloc(44 + end * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + end * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(end * 4, 40);
  for (let i = 0; i < end; i++) { b.writeInt16LE(Math.round(out.L[i] * norm * 32767), 44 + i * 4); b.writeInt16LE(Math.round(out.R[i] * norm * 32767), 46 + i * 4); }
  return b;
}

module.exports = { mische };
