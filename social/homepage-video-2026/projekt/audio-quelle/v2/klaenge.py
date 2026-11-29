#!/usr/bin/env python3
"""Instrumente und Effekte – alles reine Synthese (dsp.py). Kein Sample, keine SoundFont."""
import numpy as np
from dsp import (SR, midi_hz, saw_blep, sine, tri_blep, lp, lp24, bp, hp, pan, fade)

RNG = np.random.default_rng(2026)


def _t(n):
    return np.arange(n) / SR


# ---------------------------------------------------------------- Fläche (Pad)
def pad_note(midi, dur, att=1.2, rel=1.8, vel=1.0, spread=0.85):
    """Warme Analog-Fläche: 5 verstimmte PolyBLEP-Sägezähne, leicht driftend, im Stereofeld verteilt.
    Gefiltert wird erst auf dem Pad-Bus (gemeinsamer Filter-Sweep)."""
    n = int((dur + rel) * SR)
    t = _t(n)
    f0 = midi_hz(midi)
    cents = [-15, -6, 0, 7, 14]
    pans = [-spread, -spread * 0.45, 0.0, spread * 0.45, spread]
    out = np.zeros((2, n))
    for c, p in zip(cents, pans):
        drift = 2.5 * np.sin(2 * np.pi * RNG.uniform(0.07, 0.23) * t + RNG.uniform(0, 6.28))
        f = f0 * 2 ** ((c + drift) / 1200)
        out += pan(saw_blep(np.full(n, 1.0) * f, RNG.uniform()), p)
    env = np.ones(n)
    a = int(att * SR)
    r = int(rel * SR)
    d = int(dur * SR)
    env[:a] = fade(a, "in")
    env[d:] = fade(n - d, "out")
    return out * env * vel / 5.0


# ---------------------------------------------------------------- Bass
def bass_note(midi, length, vel=1.0, bright=1.0, sub=1.0, rel=0.025):
    """Puls-Bass: Sinus-Sub auf dem Grundton + gefilterter Sägezahn eine Oktave höher (Zupf-Hüllkurve)."""
    n = int((length + rel) * SR)
    t = _t(n)
    f = midi_hz(midi)
    s = sine(np.full(n, f), 0.0)
    s = np.tanh(1.6 * s) / np.tanh(1.6)          # etwas Obertöne → auch auf Handy-Lautsprechern hörbar
    w = saw_blep(np.full(n, 2 * f), 0.0) * 0.6 + saw_blep(np.full(n, 2 * f * 1.003), 0.5) * 0.4
    cut = 140 + bright * 1300 * np.exp(-t / 0.07)
    w = lp24(w, cut, 0.9)
    env = np.ones(n)
    a = int(0.004 * SR)
    env[:a] = fade(a, "in")
    g = int(length * SR)
    env[g:] = fade(n - g, "out")
    env *= 0.75 + 0.25 * np.exp(-t / 0.12)
    y = (s * 0.85 * sub + w * 0.75) * env * vel
    return np.stack([y, y])


# ---------------------------------------------------------------- Arpeggio (Pluck)
def pluck_note(midi, vel=1.0, decay=0.17, bright=1.0, length=0.7):
    n = int(length * SR)
    t = _t(n)
    f = midi_hz(midi)
    x = saw_blep(np.full(n, f), RNG.uniform()) * 0.55 + saw_blep(np.full(n, f * 1.004), RNG.uniform()) * 0.45
    x += 0.35 * (saw_blep(np.full(n, f), 0.0) - saw_blep(np.full(n, f), 0.5))  # etwas Rechteck → hohl, präzise
    cut = 380 + bright * (2600 + 1.5 * f) * np.exp(-t / 0.055)
    x = lp24(x, cut, 0.8)
    env = np.exp(-t / decay)
    a = int(0.0015 * SR)
    env[:a] *= fade(a, "in")
    e = int(0.03 * SR)
    env[-e:] *= fade(e, "out")
    return x * env * vel


# ---------------------------------------------------------------- Lead (Gegenmelodie)
def lead_line(notes, total_n, glide=0.06):
    """Monophone, weiche Lead-Stimme: notes = [(start_s, midi, dauer_s, vel)].
    Gleiten zwischen Tönen, Vibrato verzögert, Hüllkurve folgt einem Gate (klickfrei)."""
    gate = np.zeros(total_n)
    pitch = np.full(total_n, np.nan)
    velc = np.zeros(total_n)
    for st, m, du, v in notes:
        a = int(st * SR)
        b = int((st + du) * SR) - int(0.02 * SR)
        gate[a:b] = 1.0
        pitch[a:int((st + du) * SR)] = m
        velc[a:int((st + du) * SR)] = v
    # Tonhöhe halten zwischen Noten
    idx = np.where(~np.isnan(pitch), np.arange(total_n), 0)
    np.maximum.accumulate(idx, out=idx)
    pitch = pitch[idx]
    pitch[np.isnan(pitch)] = notes[0][1]
    velc = velc[idx]
    # Glide: Einpol-Glättung der Tonhöhe
    from scipy.signal import lfilter
    c = np.exp(-1 / (glide * SR))
    pitch = lfilter([1 - c], [1, -c], pitch, zi=[pitch[0] * c])[0]
    ca = np.exp(-1 / (0.05 * SR))
    cr = np.exp(-1 / (0.28 * SR))
    from dsp import _env_follow
    env = _env_follow(gate, ca, cr)
    t = _t(total_n)
    vib = 9 * np.sin(2 * np.pi * 5.1 * t) * np.clip(env, 0, 1) ** 3  # Cent, wächst mit gehaltener Note
    f = midi_hz(pitch + vib / 100)
    x = saw_blep(f * 2 ** (-4 / 1200), 0.1) * 0.4 + saw_blep(f * 2 ** (4 / 1200), 0.6) * 0.4 + tri_blep(f) * 0.9
    x = lp24(x, 700 + 1500 * env * velc, 0.7)
    y = x * env * velc
    return y


# ---------------------------------------------------------------- Schlagzeug
def kick(vel=1.0):
    """Tiefe, weiche Kick: Sinus mit Tonhöhen-Hüllkurve 150→50 Hz, kaum Klick."""
    n = int(0.55 * SR)
    t = _t(n)
    f = 50 + 100 * np.exp(-t / 0.035)
    y = sine(f, 0.0)
    env = np.exp(-t / 0.26)
    a = int(0.0012 * SR)
    env[:a] *= fade(a, "in")
    env[-int(0.04 * SR):] *= fade(int(0.04 * SR), "out")
    y = np.tanh(1.8 * y * env) / np.tanh(1.8)
    click = lp(RNG.standard_normal(n) * np.exp(-t / 0.003), 2500, 0.7) * 0.18
    y = (y + click) * vel
    return np.stack([y, y])


_HAT_F = np.array([205.3, 304.4, 369.6, 522.7, 540.0, 800.0]) * 1.9


def hat(vel=1.0, decay=0.035, p=0.0):
    n = int((decay * 6 + 0.01) * SR)
    t = _t(n)
    m = sum(np.sign(np.sin(2 * np.pi * f * t + RNG.uniform(0, 6.28))) for f in _HAT_F) / 6
    x = 0.55 * m + 0.6 * RNG.standard_normal(n)
    x = hp(bp(x, 10000, 0.9), 7500, 0.7)
    env = np.exp(-t / decay)
    a = int(0.0006 * SR)
    env[:a] *= fade(a, "in")
    env[-int(0.005 * SR):] *= fade(int(0.005 * SR), "out")
    return pan(x * env * vel, p)


def clap(vel=1.0):
    """Leiser Clap: drei kurze Rauschstöße + kurzer Schweif, Bandpass um 1,4 kHz."""
    n = int(0.35 * SR)
    t = _t(n)
    env = np.zeros(n)
    for k, d in enumerate([0.0, 0.009, 0.019]):
        i = int(d * SR)
        env[i:] += np.exp(-(t[: n - i]) / 0.006) * (0.8 if k < 2 else 1.0)
    env += 0.5 * np.exp(-np.maximum(0, t - 0.02) / 0.09) * (t > 0.02)
    out = []
    for ch in range(2):
        x = bp(RNG.standard_normal(n), 1400, 1.1) + 0.3 * bp(RNG.standard_normal(n), 3200, 1.5)
        out.append(x * env * vel)
    out = np.stack(out)
    out[:, -int(0.01 * SR):] *= fade(int(0.01 * SR), "out")
    return out


def rim(vel=1.0):
    n = int(0.08 * SR)
    t = _t(n)
    x = (np.sin(2 * np.pi * 1650 * t) * 0.6 + np.sin(2 * np.pi * 520 * t) * 0.5) * np.exp(-t / 0.012)
    x += bp(RNG.standard_normal(n), 3000, 2) * np.exp(-t / 0.004) * 0.4
    x[-int(0.005 * SR):] *= fade(int(0.005 * SR), "out")
    return pan(x * vel, 0.15)


# ---------------------------------------------------------------- Einschlag („Bääm“)
def impact(length=2.5, size=1.0, chord=(41, 48, 53, 56, 60, 67)):
    """Tiefer Einschlag: Sub-Boom (Tonhöhe fällt) + gefiltertes Rauschen + kurzer tonaler Hit (Akkord).
    Rückgabe: (dry, send) – send geht in den Hall."""
    n = int(length * SR)
    t = _t(n)
    # Sub-Boom
    f = 36 + 42 * np.exp(-t / 0.18)
    boom = sine(f, 0.0) * np.exp(-t / (0.55 * size + 0.25))
    a = int(0.002 * SR)
    boom[:a] *= fade(a, "in")
    boom = np.tanh(2.2 * boom) / np.tanh(2.2)
    # Körper (hörbar auf kleinen Lautsprechern)
    body = sine(90 + 60 * np.exp(-t / 0.05), 0.0) * np.exp(-t / 0.16) * 0.45
    # Transient
    tr = bp(RNG.standard_normal(n), 2800, 0.8) * np.exp(-t / 0.004) * 0.5
    # gefiltertes Rauschen (Stereo, Filter schließt sich)
    cut = 180 + 5200 * np.exp(-t / (0.22 * size))
    nz = np.stack([lp24(RNG.standard_normal(n), cut, 0.7), lp24(RNG.standard_normal(n), cut, 0.7)])
    nz *= np.exp(-t / (0.45 * size)) * 0.55
    # tonaler Hit: Akkord aus Sägezähnen, Filter-Hüllkurve
    hit = np.zeros((2, n))
    for i, m in enumerate(chord):
        fr = midi_hz(m)
        x = saw_blep(np.full(n, fr * 2 ** (-6 / 1200)), RNG.uniform()) + saw_blep(np.full(n, fr * 2 ** (6 / 1200)), RNG.uniform())
        hit += pan(x, (-0.6 + 1.2 * i / max(1, len(chord) - 1)))
    hcut = 250 + 4200 * np.exp(-t / 0.12)
    hit = np.stack([lp24(hit[0], hcut, 0.8), lp24(hit[1], hcut, 0.8)])
    hit *= np.exp(-t / (0.7 * size)) * 0.16
    hit[:, :a] *= fade(a, "in")
    mono = (boom * 0.95 + body + tr)
    dry = np.stack([mono, mono]) + nz + hit
    send = nz * 0.9 + hit * 1.2 + np.stack([body, body]) * 0.3
    e = int(0.08 * SR)
    dry[:, -e:] *= fade(e, "out")
    return dry, send


# ---------------------------------------------------------------- Riser
def riser(length=2.5, f_from=43, f_to=77):
    """Riser, der exakt am Ende aufhört: Rauschen mit steigendem Bandpass + aufsteigender Ton (Filter-Sweep)."""
    n = int(round(length * SR))
    t = _t(n)
    x = t / length
    # Rauschen
    fc = 350 * (9500 / 350) ** (x ** 1.6)
    nz = np.stack([bp(RNG.standard_normal(n), fc, 1.4), bp(RNG.standard_normal(n), fc * 1.07, 1.4)])
    nz += 0.35 * np.stack([hp(RNG.standard_normal(n), fc, 0.7), hp(RNG.standard_normal(n), fc, 0.7)])
    nz *= (x ** 2.4) * 0.55
    # Ton: von f_from nach f_to (exponentiell), zwei verstimmte Sägezähne
    m = f_from + (f_to - f_from) * x ** 1.3
    f = midi_hz(m)
    tone = np.stack([saw_blep(f * 2 ** (-9 / 1200), 0.2), saw_blep(f * 2 ** (9 / 1200), 0.7)])
    tcut = f * (1.5 + 5 * x ** 2)
    tone = np.stack([lp24(tone[0], tcut, 1.2), lp24(tone[1], tcut, 1.2)])
    tone *= (x ** 1.7) * 0.22
    # Tremolo, das schneller wird (Spannung)
    rate = 4 + 20 * x ** 2
    trem = 0.75 + 0.25 * np.sin(2 * np.pi * np.cumsum(rate) / SR)
    y = (nz + tone) * trem
    a = int(0.05 * SR)
    y[:, :a] *= fade(a, "in")
    e = int(0.003 * SR)   # nur 3 ms Abschluss gegen Knacksen – endet praktisch exakt am Ende
    y[:, -e:] *= fade(e, "out")
    return y


# ---------------------------------------------------------------- UI-Klick
def tick(length=0.12):
    """Sehr dezenter UI-Klick: kurzer gedämpfter Doppel-Transient (Mausklick-Gefühl), kein Piepen."""
    n = int(round(length * SR))
    t = _t(n)
    rng = np.random.default_rng(11)
    y = np.zeros(n)
    for d, g, fcen in [(0.0, 1.0, 4200), (0.011, 0.45, 3000)]:
        i = int(d * SR)
        tt = t[: n - i]
        burst = bp(rng.standard_normal(n - i), fcen, 1.6) * np.exp(-tt / 0.0016)
        tock = np.sin(2 * np.pi * (fcen * 0.42) * tt) * np.exp(-tt / 0.004) * 0.35
        body = np.sin(2 * np.pi * 900 * tt) * np.exp(-tt / 0.006) * 0.18
        y[i:] += (burst + tock + body) * g
    y = hp(y, 600, 0.7)
    a = int(0.0003 * SR)
    y[:a] *= fade(a, "in")
    e = int(0.02 * SR)
    y[-e:] *= fade(e, "out")
    return np.stack([y * 0.97, y])


# ---------------------------------------------------------------- kleiner Akzent (Whoosh)
def whoosh(rise=0.55, fall=0.7):
    """Kurzer Whoosh: Rauschen, Bandpass wandert hoch und wieder runter, Spitze nach `rise` s.
    Rückgabe: (stereo, index_der_spitze)."""
    n = int((rise + fall) * SR)
    t = _t(n)
    p = int(rise * SR)
    env = np.where(t < rise, (t / rise) ** 2.2, np.exp(-(t - rise) / (fall * 0.28)))
    fc = np.where(t < rise, 500 * (6500 / 500) ** (t / rise), 6500 * (900 / 6500) ** np.minimum(1, (t - rise) / fall))
    l = bp(RNG.standard_normal(n), fc, 1.2)
    r = bp(RNG.standard_normal(n), fc * 1.05, 1.2)
    # Bewegung von links nach rechts
    pos = np.clip((t / (rise + fall)) * 2 - 1, -1, 1) * 0.6
    a = (pos + 1) * np.pi / 4
    y = np.stack([l * np.cos(a), r * np.sin(a)]) * env * 1.4
    e = int(0.03 * SR)
    y[:, -e:] *= fade(e, "out")
    return y, p
