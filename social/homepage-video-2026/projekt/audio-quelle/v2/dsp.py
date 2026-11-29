#!/usr/bin/env python3
"""Eigene DSP-Bausteine für die Homepage-Reel-Musik v2 (reine Synthese, kein Fremdmaterial).

Alles hier ist selbst geschrieben: bandbegrenzte Sägezähne (PolyBLEP), Zustandsvariablen-Filter (TPT-SVF)
mit zeitlich veränderlicher Grenzfrequenz, Ping-Pong-Delay, Faltungshall mit selbst erzeugter
Impulsantwort, Bus-Kompressor, True-Peak-Limiter (4-fach überabgetastete Spitzenerkennung) und
Lautheitsmessung nach ITU-R BS.1770 (für die automatische Pegelanpassung).
"""
import numpy as np
from numba import njit
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly, lfilter

SR = 48000


def midi_hz(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=np.float64) - 69.0) / 12.0)


# ---------------------------------------------------------------- Oszillatoren
def saw_blep(freq, phase0=0.0):
    """Bandbegrenzter Sägezahn (PolyBLEP). freq: Array in Hz je Sample (oder Skalar + Länge über np.full)."""
    freq = np.asarray(freq, dtype=np.float64)
    dt = freq / SR
    ph = (phase0 + np.cumsum(dt)) % 1.0
    y = 2.0 * ph - 1.0
    m1 = ph < dt
    t = ph[m1] / dt[m1]
    y[m1] -= t + t - t * t - 1.0
    m2 = ph > 1.0 - dt
    t = (ph[m2] - 1.0) / dt[m2]
    y[m2] -= t * t + t + t + 1.0
    return y


def sine(freq, phase0=0.0):
    freq = np.asarray(freq, dtype=np.float64)
    return np.sin(2 * np.pi * (phase0 + np.cumsum(freq) / SR))


def tri_blep(freq, phase0=0.0):
    """Dreieck aus integriertem bandbegrenztem Rechteck (leicht geglättet)."""
    sq = saw_blep(freq, phase0) - saw_blep(freq, (phase0 + 0.5) % 1.0)
    dt = np.asarray(freq) / SR
    y = np.cumsum(sq * dt * 2.0)
    y = lfilter([1, -1], [1, -0.999], y)  # Gleichanteil weg
    return y


# ---------------------------------------------------------------- Filter
@njit(cache=True)
def svf(x, cutoff, q, mode):
    """TPT-Zustandsvariablen-Filter (Cytomic). mode 0 = Tiefpass, 1 = Bandpass, 2 = Hochpass.
    cutoff: Array (Hz) gleicher Länge wie x."""
    n = x.shape[0]
    out = np.empty(n)
    ic1 = 0.0
    ic2 = 0.0
    k = 1.0 / q
    for i in range(n):
        fc = cutoff[i]
        if fc > 0.45 * 48000.0:
            fc = 0.45 * 48000.0
        if fc < 10.0:
            fc = 10.0
        g = np.tan(np.pi * fc / 48000.0)
        a1 = 1.0 / (1.0 + g * (g + k))
        a2 = g * a1
        a3 = g * a2
        v3 = x[i] - ic2
        v1 = a1 * ic1 + a2 * v3
        v2 = ic2 + a2 * ic1 + a3 * v3
        ic1 = 2.0 * v1 - ic1
        ic2 = 2.0 * v2 - ic2
        if mode == 0:
            out[i] = v2
        elif mode == 1:
            out[i] = v1
        else:
            out[i] = x[i] - k * v1 - v2
    return out


def lp(x, fc, q=0.707):
    return svf(np.ascontiguousarray(x, dtype=np.float64), _arr(fc, len(x)), q, 0)


def bp(x, fc, q=1.0):
    return svf(np.ascontiguousarray(x, dtype=np.float64), _arr(fc, len(x)), q, 1)


def hp(x, fc, q=0.707):
    return svf(np.ascontiguousarray(x, dtype=np.float64), _arr(fc, len(x)), q, 2)


def lp24(x, fc, q=0.6):
    """Zwei Tiefpässe in Reihe (24 dB/Okt.), warmer Analog-Charakter."""
    return lp(lp(x, fc, q), fc, 0.55)


def _arr(v, n):
    if np.isscalar(v):
        return np.full(n, float(v))
    return np.ascontiguousarray(v, dtype=np.float64)


def hp_st(st, fc, q=0.707):
    return np.stack([hp(st[0], fc, q), hp(st[1], fc, q)])


def lp_st(st, fc, q=0.707):
    return np.stack([lp(st[0], fc, q), lp(st[1], fc, q)])


# ---------------------------------------------------------------- Hüllkurven / Hilfen
def pan(mono, p):
    """Gleichleistungs-Panorama, p in [-1, 1]."""
    a = (p + 1) * np.pi / 4
    return np.stack([mono * np.cos(a), mono * np.sin(a)])


def add(buf, sig, start):
    """sig (2, n) ab Sample start in buf (2, N) addieren, Überhang abschneiden."""
    if start >= buf.shape[1]:
        return
    if start < 0:
        sig = sig[:, -start:]
        start = 0
    n = min(sig.shape[1], buf.shape[1] - start)
    buf[:, start:start + n] += sig[:, :n]


def fade(n, kind="in"):
    t = np.linspace(0, 1, n)
    w = np.sin(t * np.pi / 2) ** 2
    return w if kind == "in" else w[::-1]


def interp_auto(points, n):
    """Automationskurve aus (zeit_s, wert) – geometrisch interpoliert (für Frequenzen)."""
    t = np.arange(n) / SR
    ts = np.array([p[0] for p in points])
    vs = np.log(np.array([p[1] for p in points], dtype=np.float64))
    return np.exp(np.interp(t, ts, vs))


def interp_lin(points, n):
    t = np.arange(n) / SR
    return np.interp(t, [p[0] for p in points], [p[1] for p in points])


# ---------------------------------------------------------------- Effekte
def ping_pong(mono, delay_s, fb=0.45, taps=9, damp=3500.0, wide=1.0):
    """Ping-Pong-Delay: Wiederholungen abwechselnd links/rechts, jede etwas dunkler."""
    n = len(mono)
    d = int(round(delay_s * SR))
    out = np.zeros((2, n))
    y = mono.copy()
    for k in range(1, taps + 1):
        y = lp(y, damp, 0.6) * fb
        ch = (k + 1) % 2  # erste Wiederholung links, dann rechts …
        s = k * d
        if s >= n:
            break
        out[ch, s:] += y[: n - s] * wide
        out[1 - ch, s:] += y[: n - s] * (1 - wide) * 0.5
    return out


def make_ir(rt60=2.6, length=4.0, predelay=0.018, seed=7):
    """Selbst erzeugte Stereo-Impulsantwort: frühe Reflexionen + frequenzabhängig abklingendes Rauschen."""
    rng = np.random.default_rng(seed)
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    bands = [(None, 400, rt60 * 1.1), (400, 3000, rt60), (3000, None, rt60 * 0.5)]
    for ch in range(2):
        nz = rng.standard_normal(n)
        acc = np.zeros(n)
        for lo, hi, rt in bands:
            if lo is None:
                sos = butter(4, hi, "low", fs=SR, output="sos")
            elif hi is None:
                sos = butter(4, lo, "high", fs=SR, output="sos")
            else:
                sos = butter(4, [lo, hi], "band", fs=SR, output="sos")
            acc += sosfilt(sos, nz) * np.exp(-6.9078 * t / rt)
        # weicher Einsatz (Diffusion baut sich auf)
        acc *= 1 - np.exp(-t / 0.012)
        ir[ch] = acc
        # frühe Reflexionen
        for _ in range(14):
            tt = rng.uniform(0.004, 0.07)
            i = int(tt * SR)
            ir[ch, i] += rng.uniform(-1, 1) * 0.6 * np.exp(-tt / 0.05)
    pd = int(predelay * SR)
    ir = np.concatenate([np.zeros((2, pd)), ir[:, : n - pd]], axis=1)
    ir /= np.sqrt(np.sum(ir ** 2) / 2)
    return ir


def reverb(st, ir, wet=1.0, hp_fc=180.0):
    """Faltungshall (Stereo-Eingang → Stereo-Ausgang, kreuzweise leicht gemischt)."""
    m = st.mean(axis=0)
    side = (st[0] - st[1]) * 0.5
    l = fftconvolve(m + side * 0.5, ir[0])[: st.shape[1]]
    r = fftconvolve(m - side * 0.5, ir[1])[: st.shape[1]]
    out = np.stack([l, r]) * wet
    return hp_st(out, hp_fc)


@njit(cache=True)
def _env_follow(x, att, rel):
    n = x.shape[0]
    e = np.empty(n)
    s = 0.0
    for i in range(n):
        v = x[i]
        c = att if v > s else rel
        s = c * s + (1 - c) * v
        e[i] = s
    return e


def compressor(st, thresh_db=-16.0, ratio=2.0, att_ms=15.0, rel_ms=180.0, makeup_db=0.0):
    """Weicher Bus-Kompressor (RMS-artige Erkennung auf Mitte)."""
    det = np.sqrt(np.mean(st ** 2, axis=0)) + 1e-9
    att = np.exp(-1 / (att_ms * 1e-3 * SR))
    rel = np.exp(-1 / (rel_ms * 1e-3 * SR))
    env = _env_follow(det, att, rel)
    lev = 20 * np.log10(env + 1e-9)
    over = np.maximum(0, lev - thresh_db)
    # weiches Knie 6 dB
    knee = 6.0
    o2 = np.where(lev - thresh_db < knee / 2, (np.maximum(0, lev - thresh_db + knee / 2) ** 2) / (2 * knee), over)
    gr = o2 * (1 - 1 / ratio)
    g = 10 ** ((-gr + makeup_db) / 20)
    return st * g


@njit(cache=True)
def _lim_gain(req, look, rel):
    """req: benötigte Verstärkung je Sample (≤1). Laufendes Minimum über Vorschau + weiches Loslassen."""
    n = req.shape[0]
    g = np.empty(n)
    # laufendes Minimum über [i, i+look]
    mn = np.empty(n)
    for i in range(n):
        m = 1.0
        j_end = i + look
        if j_end > n:
            j_end = n
        for j in range(i, j_end):
            if req[j] < m:
                m = req[j]
        mn[i] = m
    s = 1.0
    for i in range(n):
        t = mn[i]
        if t < s:
            s = t
        else:
            s = rel * s + (1 - rel) * t
        g[i] = s
    return g


def true_peak_limiter(st, ceiling_db=-1.6, look_ms=2.0, rel_ms=120.0):
    """Limiter: Spitzen 4-fach überabgetastet erkennen (True Peak), Verstärkung glatt (Vorschau + Mittelung)."""
    ceil = 10 ** (ceiling_db / 20)
    up = resample_poly(st, 4, 1, axis=1)
    pk4 = np.max(np.abs(up), axis=0)
    pk = pk4[: (len(pk4) // 4) * 4].reshape(-1, 4).max(axis=1)
    pk = np.concatenate([pk, np.zeros(st.shape[1] - len(pk))])[: st.shape[1]]
    pk = np.maximum(pk, np.max(np.abs(st), axis=0))
    req = np.minimum(1.0, ceil / (pk + 1e-12))
    look = int(look_ms * 1e-3 * SR)
    g = _lim_gain(req, 2 * look, np.exp(-1 / (rel_ms * 1e-3 * SR)))
    # Glättung (gleitender Mittelwert über Vorschau-Länge), dann um diese Länge vorziehen
    k = np.ones(look) / look
    gs = np.convolve(g, k, mode="full")[look - 1: look - 1 + len(g)]
    gs = np.minimum(gs, g)  # nie mehr als benötigt
    return st * gs


def lufs(st):
    """Integrierte Lautheit nach ITU-R BS.1770-4 (K-Gewichtung, Gating) für 48 kHz."""
    b1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]
    a1 = [1.0, -1.69065929318241, 0.73248077421585]
    b2 = [1.0, -2.0, 1.0]
    a2 = [1.0, -1.99004745483398, 0.99007225036621]
    y = lfilter(b2, a2, lfilter(b1, a1, st, axis=1), axis=1)
    blk = int(0.4 * SR)
    hop = int(0.1 * SR)
    z = []
    for s in range(0, y.shape[1] - blk, hop):
        z.append(np.sum(np.mean(y[:, s:s + blk] ** 2, axis=1)))
    z = np.array(z)
    lk = -0.691 + 10 * np.log10(z + 1e-12)
    z1 = z[lk > -70]
    rel = -0.691 + 10 * np.log10(np.mean(z1)) - 10
    z2 = z1[(-0.691 + 10 * np.log10(z1)) > rel]
    return -0.691 + 10 * np.log10(np.mean(z2))


def true_peak_db(st):
    up = resample_poly(st, 4, 1, axis=1)
    return 20 * np.log10(np.max(np.abs(up)) + 1e-12)
