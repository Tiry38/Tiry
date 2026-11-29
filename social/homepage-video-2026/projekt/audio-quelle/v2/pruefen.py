#!/usr/bin/env python3
"""Prüft die v2-Tonspur: Wellenform/Spektrogramm-PNGs, Pegel, Lücken, Kick-Raster (librosa).
Aufruf: python3 pruefen.py   → Bilder in ./pruefung/"""
import os
import numpy as np
import soundfile as sf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import librosa
import librosa.display
from scipy.signal import butter, sosfiltfilt

HIER = os.path.dirname(os.path.abspath(__file__))
AUD = os.path.join(HIER, "..", "..", "public", "audio", "v2")
OUT = os.path.join(HIER, "pruefung")
os.makedirs(OUT, exist_ok=True)
BEAT = 0.625


def bild(name, marks=(), grid=None, zoom=None):
    x, sr = sf.read(os.path.join(AUD, name), always_2d=True)
    t = np.arange(len(x)) / sr
    mono = x.mean(axis=1)
    fig, ax = plt.subplots(2, 1, figsize=(18, 8), sharex=True)
    ax[0].plot(t, x[:, 0], lw=0.25)
    ax[0].plot(t, x[:, 1], lw=0.25, alpha=0.6)
    ax[0].axhline(10 ** (-1 / 20), color="r", lw=0.6)
    ax[0].axhline(-10 ** (-1 / 20), color="r", lw=0.6)
    ax[0].set_ylim(-1.05, 1.05)
    hop = 256 if len(mono) < sr * 5 else 512
    S = librosa.amplitude_to_db(np.abs(librosa.stft(mono.astype(np.float32), n_fft=2048, hop_length=hop)), ref=np.max)
    librosa.display.specshow(S, sr=sr, hop_length=hop, x_axis="time", y_axis="log", ax=ax[1], vmin=-90, cmap="magma")
    if grid:
        for g in np.arange(0, t[-1], grid):
            ax[0].axvline(g, color="k", lw=0.3, alpha=0.3)
    for m in marks:
        ax[0].axvline(m, color="g", lw=1.2)
        ax[1].axvline(m, color="c", lw=1.0)
    if zoom:
        ax[0].set_xlim(*zoom)
    ax[0].set_title(f"{name} – Wellenform (rot = −1 dBFS, grün = Schnittzeiten)")
    fig.tight_layout()
    p = os.path.join(OUT, name.replace(".wav", "") + (f"_{zoom[0]:g}-{zoom[1]:g}" if zoom else "") + ".png")
    fig.savefig(p, dpi=70)
    plt.close(fig)
    pk = 20 * np.log10(np.max(np.abs(x)) + 1e-12)
    print(f"{name}: {len(x)/sr:.4f} s, {sr} Hz, {x.shape[1]} Kanäle, Spitze {pk:.2f} dBFS, Bild {p}")
    return x, sr


x, sr = bild("musik.wav", marks=(0, 2.5, 7.5, 10, 25, 27.5, 42.5, 52.5, 60, 62.5, 68, 70), grid=2.5)
for z in [(8.5, 11.5), (26, 29), (61, 64)]:
    bild("musik.wav", marks=(10, 27.5, 62.5), zoom=z)
bild("impact.wav")
bild("riser.wav", marks=(2.5,))
bild("tick.wav")

mono = x.mean(axis=1)
# Lücken: RMS in 50-ms-Fenstern bis 60 s
w = int(0.05 * sr)
rms = np.sqrt(np.mean(mono[: int(70 * sr // w) * w].reshape(-1, w) ** 2, axis=1))
leise = np.where(20 * np.log10(rms + 1e-12) < -50)[0]
print("Fenster unter −50 dBFS RMS vor 70 s:", [round(i * 0.05, 2) for i in leise[:20]] or "keine")
print("Samples mit |x| ≥ 0,999:", int(np.sum(np.abs(x) >= 0.999)))

# Einschläge: stärkster Pegelanstieg im Bassbereich nahe 0 / 10 / 52,5 s
sos = butter(4, 150, "low", fs=sr, output="sos")
low = sosfiltfilt(sos, mono)
env = librosa.onset.onset_strength(y=low.astype(np.float32), sr=sr, hop_length=128)
ot = librosa.times_like(env, sr=sr, hop_length=128)
first = np.argmax(np.abs(mono) > 1e-4) / sr
print(f"Erster hörbarer Sample bei {first*1000:.2f} ms; Spitze in den ersten 100 ms bei "
      f"{np.argmax(np.abs(mono[:int(0.1*sr)]))/sr*1000:.1f} ms")
for z in (10.0, 62.5):
    m = (ot > z - 0.3) & (ot < z + 0.3)
    print(f"Einschlag bei {z:5.2f} s → stärkster Bass-Onset bei {ot[m][np.argmax(env[m])]:.3f} s")
# Riser-Ende: Pegel der Hochfrequenz kurz vor/nach Schnitt
sos_h = butter(4, 3000, "high", fs=sr, output="sos")
hi = sosfiltfilt(sos_h, mono)
for z in (10.0, 62.5):
    i = int(z * sr)
    pre = 20 * np.log10(np.sqrt(np.mean(hi[i - int(0.05 * sr):i] ** 2)) + 1e-12)
    print(f"Höhen (>3 kHz) 50 ms vor {z} s: {pre:.1f} dBFS")

# Kick-Raster ab 10 s
# 1) librosa-Onsets im Gesamtmix 10–42,5 s: liegt auf jedem Viertel (0,625-s-Raster) ein Onset (±20 ms)?
seg = mono[int(10 * sr): int(42.5 * sr)].astype(np.float32)
on = librosa.onset.onset_detect(y=seg, sr=sr, hop_length=128, units="time", backtrack=False) + 10.0
grid = 10.0 + np.arange(52) * BEAT
d = np.array([np.min(np.abs(on - g)) for g in grid]) * 1000
print(f"Onsets 10–42,5 s: {len(on)}; Viertel mit Onset ±20 ms: {np.sum(d <= 20)}/52, "
      f"mittlere Abweichung {np.mean(d[d <= 20]):.1f} ms, max {np.max(d[d <= 20]):.1f} ms")
on16 = (on - 10.0) / (BEAT / 4)
a16 = np.abs(on16 - np.round(on16)) * BEAT / 4 * 1000
print(f"Alle Onsets auf 16tel-Raster ±20 ms: {np.sum(a16 <= 20)}/{len(on)}")
print("  Viertel ohne Onset:", [round(g, 3) for g, x in zip(grid, d) if x > 20])
# 2) Matched Filter: Kreuzkorrelation des Mixes (unter 200 Hz) mit dem Kick-Klang (klaenge.kick)
import sys
sys.path.insert(0, HIER)
import klaenge as K
kt = K.kick(1.0)[0][: int(0.12 * sr)]
kt = sosfiltfilt(butter(4, 200, "low", fs=sr, output="sos"), kt)
lo = sosfiltfilt(butter(4, 200, "low", fs=sr, output="sos"), mono)
from scipy.signal import fftconvolve
xc = fftconvolve(lo, kt[::-1], mode="full")[len(kt) - 1:]
pos = []
for g in list(10.0 + np.arange(52) * BEAT) + list(52.5 + np.arange(6) * 2 * BEAT):   # 10–42,5 s + halbe Kick 52,5–60 s
    i0 = int((g - 0.15) * sr); i1 = int((g + 0.15) * sr)
    pos.append((i0 + np.argmax(xc[i0:i1])) / sr - g)
pos = np.array(pos) * 1000
print("  größte Abweichungen (s, ms):", [(round(10+i*BEAT,3), round(float(pos[i]),1)) for i in np.argsort(-np.abs(pos[:52]))[:3]])
print(f"Kick-Matched-Filter 10–42,5 s (52 Viertel): Abweichung Mittel {np.mean(pos[:52]):+.2f} ms, "
      f"max |{np.max(np.abs(pos[:52])):.2f}| ms")
print(f"Kick-Matched-Filter 52,5–60 s (halbierte Kick, 6 Schläge): Abweichungen {np.round(pos[52:], 2)} ms")
tempo, beats = librosa.beat.beat_track(y=seg, sr=sr, start_bpm=96, units="time")
bt = beats + 10.0
dv = ((bt - 10.0) / BEAT - np.round((bt - 10.0) / BEAT)) * BEAT * 1000
print(f"librosa-Tempo 10–42,5 s: {float(np.atleast_1d(tempo)[0]):.1f} BPM, Beat-Abweichung vom Raster: "
      f"Mittel {np.mean(dv):+.1f} ms, max |{np.max(np.abs(dv)):.1f}| ms")
