#!/usr/bin/env python3
"""Prüft musik.wav: Wellenform + Spektrogramm als PNG, Onsets an Taktgrenzen (librosa)."""
import os, sys
import numpy as np
import soundfile as sf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import librosa

HIER = os.path.dirname(os.path.abspath(__file__))
WAV = os.path.join(HIER, "..", "public", "audio", "musik.wav")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HIER, "pruefung")
os.makedirs(OUT, exist_ok=True)

x, sr = sf.read(WAV, always_2d=True)
mono = x.mean(axis=1)
t = np.arange(len(mono)) / sr
print(f"Dauer {len(mono)/sr:.3f} s, Spitze {20*np.log10(np.abs(x).max()):.2f} dBFS")

fig, ax = plt.subplots(2, 1, figsize=(16, 8), sharex=True)
ax[0].plot(t, x[:, 0], lw=0.3); ax[0].plot(t, x[:, 1], lw=0.3, alpha=0.6)
ax[0].set_ylim(-1, 1); ax[0].axhline(10 ** (-1 / 20), color="r", lw=0.5)
for b in range(0, 41, 3):
    ax[0].axvline(b, color="k", lw=0.4, alpha=0.4); ax[1].axvline(b, color="w", lw=0.4, alpha=0.5)
S = librosa.amplitude_to_db(np.abs(librosa.stft(mono.astype(np.float32), n_fft=4096, hop_length=512)), ref=np.max)
librosa.display.specshow(S, sr=sr, hop_length=512, x_axis="time", y_axis="log", ax=ax[1], vmin=-90)
ax[0].set_title("musik.wav – Wellenform (rote Linie = -1 dBFS), Taktlinien alle 3 s")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "musik_pruefung.png"), dpi=80)

# Onsets: Bass-/Tieftonband (< 300 Hz) zeigt die Akkordwechsel
y = mono.astype(np.float32)
env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=256, fmax=400, n_mels=40)
ons = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=256, units="time", backtrack=False)
print("erste Onset-Zeit:", round(float(ons[0]), 3) if len(ons) else None)
print("Takt  Soll   nächster Onset  Abweichung")
ok = True
for b in range(12):  # Takt 13 = liegender Schlussakkord, kein neuer Anschlag
    soll = 3.0 * b
    naechst = ons[np.argmin(np.abs(ons - soll))]
    dev = naechst - soll
    flag = "ok" if abs(dev) <= 0.06 else "!!"
    ok &= abs(dev) <= 0.06
    print(f"{b+1:>4}  {soll:5.1f}  {naechst:8.3f}       {dev*1000:+6.0f} ms  {flag}")
# Anfangsstille
thr = 10 ** (-50 / 20)
erst = np.argmax(np.abs(mono) > thr) / sr
print(f"erstes Signal > -50 dBFS bei {erst*1000:.1f} ms")
print("ALLE TAKTE OK" if ok else "ABWEICHUNG")
