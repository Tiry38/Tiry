#!/usr/bin/env python3
"""Velocenter Reel 2026 – Geräusche, komplett selbst synthetisiert (numpy/scipy, keine Samples).

Aufruf:  python3 geraeusche.py  ->  ../public/audio/{wind-boe,laub-rascheln,freilauf,klick,whoosh,glitzer}.wav
"""
import os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt

SR = 48000
HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "..", "public", "audio")
rng = np.random.default_rng(2026)


def t_achse(dauer):
    return np.arange(int(round(dauer * SR))) / SR


def bp(x, lo, hi, ordn=2):
    return sosfilt(butter(ordn, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)


def lp(x, f, ordn=2):
    return sosfilt(butter(ordn, f, "low", fs=SR, output="sos"), x, axis=0)


def hp(x, f, ordn=2):
    return sosfilt(butter(ordn, f, "high", fs=SR, output="sos"), x, axis=0)


def rosa(n):
    """Rosa Rauschen über 1/f-Formung im Frequenzbereich."""
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.arange(len(X)); f[0] = 1
    return np.fft.irfft(X / np.sqrt(f), n)


def glatt(n, schnell):
    """Langsam schwankende Hüllkurve 0..1 (tiefpassgefiltertes Rauschen)."""
    x = sosfiltfilt(butter(1, schnell, "low", fs=SR, output="sos"), rng.standard_normal(n + SR))[SR // 2: SR // 2 + n]
    return (x - x.min()) / (x.max() - x.min() + 1e-12)


def zeitvariabler_bp(x, mitte, breite_rel=0.6, block=256):
    """Bandpass mit wanderndem Mittenfrequenz-Verlauf (blockweise, 1-Pol-Zustandsvariablen-Filter)."""
    y = np.zeros_like(x)
    lowz = bandz = 0.0
    for i in range(0, len(x), block):
        fc = float(mitte[min(i, len(mitte) - 1)])
        f = 2 * np.sin(np.pi * min(fc, SR / 6) / SR)
        q = breite_rel
        for j in range(i, min(i + block, len(x))):
            high = x[j] - lowz - q * bandz
            bandz += f * high
            lowz += f * bandz
            y[j] = bandz
    return y


def stereo(l, r=None, breite=0.0):
    if r is None:
        r = l
    return np.stack([l, r], axis=1) if breite == 0 else np.stack([l, (1 - breite) * l + breite * r], axis=1)


def fades(x, ein=0.01, aus=0.01):
    n = len(x)
    e = np.ones(n)
    a, b = int(ein * SR), int(aus * SR)
    if a: e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b: e[-b:] = np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x * e[:, None]


def schreiben(name, x, spitze_db):
    x = x - x.mean(axis=0)
    x = x / (np.abs(x).max() + 1e-12) * 10 ** (spitze_db / 20)
    pfad = os.path.join(ZIEL, name)
    sf.write(pfad, x.astype(np.float32), SR, subtype="PCM_24")
    print(f"{name:20s} {len(x)/SR:6.3f} s  Spitze {spitze_db} dBFS")


def wind_boe():
    t = t_achse(2.5); n = len(t)
    h = np.sin(np.pi * np.clip(t / 2.5, 0, 1)) ** 2.2            # An- und Abschwellen
    h *= 0.85 + 0.15 * glatt(n, 6)
    mitte = 320 + 700 * h                                        # Böe wird heller, wenn sie stärker ist
    kan = []
    for k in range(2):
        r = rosa(n)
        y = zeitvariabler_bp(r, mitte, 0.7) * h
        y += lp(rng.standard_normal(n), 2500) * 0.03 * h          # feiner Luft-Anteil
        kan.append(lp(hp(y, 60), 4000))
    return fades(stereo(kan[0], kan[1]), 0.05, 0.1)


def laub_rascheln(dauer=12.0):
    """Gleichmäßiges Laub-Bett. Loopbar: zirkuläre Erzeugung (FFT-basiert, Ende = Anfang)."""
    n = int(dauer * SR)
    kan = []
    for k in range(2):
        # leichter Wind-Grund (zirkulär rosa gefiltert)
        X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
        form = 1 / np.sqrt(np.maximum(f, 20)) * (f > 80) * np.exp(-f / 1800)
        grund = np.fft.irfft(X * form, n)
        grund /= np.abs(grund).max()
        # Laub: viele kurze, helle Rausch-Knister (Blatt an Blatt), Dichte schwankt sanft (periodisch)
        knister = np.zeros(n)
        tt = np.arange(n) / SR
        dichte = 0.6 + 0.4 * np.sin(2 * np.pi * tt / dauer * 3 + k) * np.sin(2 * np.pi * tt / dauer * 2 + 1.3)
        anzahl = int(dauer * 220)
        pos = rng.integers(0, n, anzahl)
        for p in pos:
            if rng.random() > dichte[p]:
                continue
            L = int(SR * rng.uniform(0.004, 0.025))
            env = np.exp(-np.linspace(0, rng.uniform(4, 9), L)) * rng.uniform(0.2, 1.0)
            idx = (p + np.arange(L)) % n                         # zirkulär -> nahtloser Loop
            knister[idx] += rng.standard_normal(L) * env
        knister = np.fft.irfft(np.fft.rfft(knister) * ((f > 1500) & (f < 9000)) * (1 / np.maximum(f, 1) ** 0.3), n)
        knister /= np.abs(knister).max() + 1e-12
        kan.append(0.55 * grund + 0.45 * knister)
    return stereo(kan[0], kan[1])


def freilauf():
    """Freilauf-Ticken: Sperrklinke trifft Zahnkranz, Rate nimmt ab (Rad rollt aus)."""
    dauer = 1.8; n = int(dauer * SR)
    y = np.zeros(n)
    t = 0.0
    rate0, rate1 = 38.0, 6.0                                     # Klicks pro Sekunde
    while t < dauer - 0.02:
        r = rate0 * (rate1 / rate0) ** (t / dauer) ** 0.8
        lautst = 0.9 - 0.45 * (t / dauer)
        p = int(t * SR)
        L = int(0.006 * SR)
        k = np.arange(L) / SR
        klick = (np.sin(2 * np.pi * 4200 * k) * 0.6 + np.sin(2 * np.pi * 6900 * k) * 0.4
                 + rng.standard_normal(L) * 0.5) * np.exp(-k * 1400)
        if p + L < n:
            y[p:p + L] += klick * lautst * rng.uniform(0.85, 1.0)
        t += 1.0 / r * rng.uniform(0.96, 1.04)
    y = bp(y, 1500, 12000)
    st = stereo(y, np.concatenate([np.zeros(10), y[:-10]]))
    return fades(st, 0.001, 0.08)


def klick():
    """Weicher UI-Tipp: kurzer gedämpfter Holz-/Glas-Ton + winziger Transient."""
    t = t_achse(0.15)
    ton = (np.sin(2 * np.pi * 1180 * t) * 0.6 + np.sin(2 * np.pi * 2360 * t) * 0.15
           + np.sin(2 * np.pi * 620 * t) * 0.35) * np.exp(-t * 55)
    trans = lp(rng.standard_normal(len(t)), 5000) * np.exp(-t * 900) * 0.25
    y = lp(ton + trans, 6000)
    y *= np.minimum(1, t / 0.0015)
    return fades(stereo(y), 0.0, 0.03)


def whoosh():
    t = t_achse(1.0); n = len(t)
    h = np.exp(-((t - 0.52) / 0.2) ** 2)                          # weicher Bogen
    mitte = 300 + 1700 * np.exp(-((t - 0.55) / 0.22) ** 2)        # Tonhöhe der Luft steigt und fällt
    l = zeitvariabler_bp(rosa(n), mitte, 0.9) * h
    r = zeitvariabler_bp(rosa(n), mitte * 1.05, 0.9) * h
    pan = 0.5 + 0.35 * np.tanh((t - 0.5) * 5)                     # leichte Bewegung links -> rechts
    return fades(np.stack([l * (1 - pan) * 1.4, r * pan * 1.4], axis=1), 0.02, 0.05)


def glitzer():
    """Feines Funkeln: hohe Glöckchen (inharmonische Partialtöne), zufällig verteilt, leise."""
    dauer = 1.5; n = int(dauer * SR)
    out = np.zeros((n, 2))
    toene = [2349.3, 2793.8, 3135.9, 3520.0, 3729.3, 4186.0, 4698.6]   # D-Dur-nahe Töne (D7 ... D8)
    for i in range(16):
        start = rng.uniform(0.0, 0.95) ** 1.3
        f0 = toene[rng.integers(len(toene))]
        L = int(SR * 0.6)
        k = np.arange(L) / SR
        z = (np.sin(2 * np.pi * f0 * k) + 0.35 * np.sin(2 * np.pi * f0 * 2.76 * k) * np.exp(-k * 25)
             + 0.15 * np.sin(2 * np.pi * f0 * 5.4 * k) * np.exp(-k * 40)) * np.exp(-k * rng.uniform(6, 10))
        z *= np.minimum(1, k / 0.002) * rng.uniform(0.35, 1.0) * (1 - 0.4 * start / 0.95)
        p = int(start * SR)
        pan = rng.uniform(0.2, 0.8)
        m = min(L, n - p)
        out[p:p + m, 0] += z[:m] * np.sqrt(1 - pan)
        out[p:p + m, 1] += z[:m] * np.sqrt(pan)
    # kleiner Raum: kurzes Feedback-Delay
    for d, g in [(0.037, 0.3), (0.071, 0.18), (0.113, 0.1)]:
        s = int(d * SR)
        out[s:] += out[:-s][:, ::-1] * g
    return fades(out, 0.0, 0.3)


if __name__ == "__main__":
    os.makedirs(ZIEL, exist_ok=True)
    schreiben("wind-boe.wav", wind_boe(), -10.0)
    schreiben("laub-rascheln.wav", laub_rascheln(), -15.0)
    schreiben("freilauf.wav", freilauf(), -8.0)
    schreiben("klick.wav", klick(), -9.0)
    schreiben("whoosh.wav", whoosh(), -12.0)
    schreiben("glitzer.wav", glitzer(), -12.0)
