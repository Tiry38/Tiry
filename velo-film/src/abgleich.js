'use strict';
// Abgleich zweier Aufnahmen desselben Textes (Offline-Stimme als Vorlage, Gemini-Aufnahme): Mel-Merkmale + DTW.
// Liefert für Zeitpunkte der Vorlage die passenden Zeitpunkte in der Aufnahme (Verfahren wie „aeneas“).

function merkmale(samples, sr, hop = 0.04) {
  const N = 1024, H = Math.round(sr * hop), B = 24, fr = Math.max(1, Math.floor((samples.length - N) / H) + 1);
  const win = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const mel = f => 2595 * Math.log10(1 + f / 700), lo = mel(80), hi = mel(Math.min(7600, sr / 2 - 1));
  const kanten = Array.from({ length: B + 2 }, (_, i) => { const m = lo + (hi - lo) * i / (B + 1); return Math.floor((700 * (10 ** (m / 2595) - 1)) / sr * N); });
  const re = new Float64Array(N), im = new Float64Array(N), out = Array.from({ length: fr }, () => new Float64Array(B));
  const bits = Math.log2(N), rev = new Uint32Array(N); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  for (let f = 0; f < fr; f++) {
    for (let i = 0; i < N; i++) { const s = samples[f * H + i] || 0; re[rev[i]] = s * win[i]; im[rev[i]] = 0; }
    for (let size = 2; size <= N; size <<= 1) { const h = size >> 1, a = -2 * Math.PI / size;
      for (let i = 0; i < N; i += size) for (let j = 0; j < h; j++) { const c = Math.cos(a * j), s = Math.sin(a * j), k = i + j + h;
        const tr = re[k] * c - im[k] * s, ti = re[k] * s + im[k] * c; re[k] = re[i + j] - tr; im[k] = im[i + j] - ti; re[i + j] += tr; im[i + j] += ti; } }
    for (let b = 0; b < B; b++) { let e = 1e-9; const a0 = kanten[b], a1 = kanten[b + 1], a2 = kanten[b + 2];
      for (let k = a0; k < a2; k++) { const w = k < a1 ? (k - a0) / Math.max(1, a1 - a0) : (a2 - k) / Math.max(1, a2 - a1); e += w * (re[k] * re[k] + im[k] * im[k]); }
      out[f][b] = Math.log(e); }
  }
  // je Band normieren (Sprecherunterschiede ausgleichen), dann je Rahmen Mittelwert abziehen
  for (let b = 0; b < B; b++) { let m = 0, v = 0; for (const r of out) m += r[b]; m /= fr; for (const r of out) v += (r[b] - m) ** 2; v = Math.sqrt(v / fr) || 1; for (const r of out) r[b] = (r[b] - m) / v; }
  return { f: out, hop };
}

// DTW mit Band (Sakoe-Chiba relativ zur Diagonale); gibt für jeden Rahmen der Vorlage den Rahmen der Aufnahme
function dtw(A, B, band = 0.12) {
  const n = A.length, m = B.length, w = Math.max(30, Math.round(Math.max(n, m) * band)), INF = 1e30;
  const lo = i => Math.max(0, Math.floor(i * m / n) - w), hi = i => Math.min(m - 1, Math.floor(i * m / n) + w);
  const D = [], P = []; const dist = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) { const d = a[k] - b[k]; s += d * d; } return Math.sqrt(s); };
  for (let i = 0; i < n; i++) { const l = lo(i), h = hi(i), row = new Float64Array(h - l + 1).fill(INF), pr = new Uint8Array(h - l + 1); D.push({ l, row }); P.push(pr);
    for (let j = l; j <= h; j++) { const c = dist(A[i], B[j]); let best = INF, p = 0;
      if (i === 0 && j === 0) best = 0;
      else { const up = i > 0 ? get(D[i - 1], j) : INF, le = j > l ? row[j - 1 - l] : INF, di = i > 0 ? get(D[i - 1], j - 1) : INF;
        if (di <= up && di <= le) { best = di; p = 0; } else if (up <= le) { best = up; p = 1; } else { best = le; p = 2; } }
      row[j - l] = best + c; pr[j - l] = p; } }
  function get(d, j) { const k = j - d.l; return k >= 0 && k < d.row.length ? d.row[k] : INF; }
  const map = new Int32Array(n).fill(-1); let i = n - 1, j = m - 1;
  while (i >= 0 && j >= 0) { if (map[i] < 0) map[i] = j; const p = P[i][j - D[i].l]; if (i === 0 && j === 0) break; if (p === 0) { i--; j--; } else if (p === 1) i--; else j--; }
  for (let k = 0; k < n; k++) if (map[k] < 0) map[k] = k > 0 ? map[k - 1] : 0;
  return map;
}

// vorlage: Float32 der Offline-Stimme (alle Abschnitte hintereinander), grenzenVorlage: Zeiten der Abschnittswechsel darin
function abgleich(vorlage, srV, aufnahme, srA, grenzenVorlage) {
  const a = merkmale(vorlage, srV), b = merkmale(aufnahme, srA), map = dtw(a.f, b.f);
  return grenzenVorlage.map(t => map[Math.min(map.length - 1, Math.round(t / a.hop))] * b.hop);
}

module.exports = { abgleich, merkmale, dtw };
