#!/usr/bin/env python3
"""Velocenter Reel 2026 – Musik (eigene Komposition).

D-Dur, 80 BPM, 4/4, 1 Takt = 3,0 s, 13 Takte = 39 s + 1,5 s Ausklang = 40,5 s.
Noten werden hier selbst geschrieben (mido), mit FluidSynth + FluidR3_GM (MIT-Lizenz)
gerendert, danach in numpy gemischt, mit selbst erzeugter Impulsantwort verhallt.

Aufruf:  python3 musik.py   ->  ../public/audio/musik.wav
Voraussetzung: apt-get install fluidsynth fluid-soundfont-gm ; pip install mido numpy scipy soundfile
"""
import os, subprocess, tempfile
import numpy as np
import mido
import soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "..", "public", "audio", "musik.wav")
SF2 = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
SR = 48000
PPQ = 480
TEMPO = mido.bpm2tempo(80)          # 750000 us pro Viertel
BAR = 4 * PPQ                       # Ticks pro Takt (= 3,0 s)
DAUER = 40.5

# ---------------------------------------------------------------- Harmonik
# Takt: (Name, Bass, Quinte/LH, Akkordtöne RH, Streicher-Voicing)
AKKORDE = [
    ("Dadd9",  38, 45, [62, 66, 69, 76], None),               # 1  I
    ("Bm7",    35, 42, [62, 66, 69, 74], None),               # 2  vi
    ("Gmaj7",  31, 38, [59, 62, 66, 71], [55, 59, 62, 66]),   # 3  IV
    ("Asus4",  33, 40, [57, 62, 64, 69], [57, 62, 64, 69]),   # 4  Vsus4
    ("Bm9",    35, 42, [62, 66, 69, 73], [54, 61, 62, 66]),   # 5  vi9 (Steigerung)
    ("Gmaj9",  31, 38, [59, 62, 66, 69], [55, 59, 62, 66]),   # 6  IV
    ("D/F#",   42, 45, [62, 66, 69, 74], [54, 57, 62, 66]),   # 7  I6
    ("Em7",    40, 47, [62, 67, 71, 74], [55, 59, 62, 67]),   # 8  ii7
    ("Gmaj7",  31, 38, [59, 62, 66, 71], [55, 59, 62, 66]),   # 9  IV
    ("Bm7",    35, 42, [62, 66, 69, 74], [54, 57, 62, 66]),   # 10 vi
    ("A7sus4", 33, 40, [62, 64, 67, 69], [55, 57, 62, 64]),   # 11 V7sus4 -> V7 (Spannung)
    ("Dadd9",  38, 45, [62, 66, 69, 76], [50, 57, 62, 66]),   # 12 I (Auflösung bei 33,0 s)
    ("Dadd9",  38, 45, [62, 66, 69, 76], [50, 57, 62, 66]),   # 13 I liegend
]

# Melodie-Oberstimme pro Takt: Liste (Beat-Position, Note, Länge in Beats, Velocity)
MELODIE = {
    0:  [(0.0, 76, 2.0, 46), (2.5, 74, 1.5, 40)],
    1:  [(0.0, 74, 1.5, 44), (2.0, 73, 0.5, 36), (2.5, 69, 1.5, 40)],
    2:  [(0.0, 71, 2.0, 46), (3.0, 74, 1.0, 40)],
    3:  [(0.0, 76, 2.0, 46), (2.0, 74, 1.0, 40), (3.0, 73, 1.0, 40)],
    5:  [(0.0, 78, 2.0, 52), (2.5, 76, 1.5, 44)],
    6:  [(0.0, 74, 1.5, 48), (2.0, 76, 1.0, 44), (3.0, 78, 1.0, 44)],
    7:  [(0.0, 79, 2.0, 50), (2.5, 78, 1.5, 44)],
    8:  [(0.0, 78, 1.5, 48), (2.0, 76, 1.0, 42), (3.0, 74, 1.0, 42)],
    9:  [(0.0, 73, 2.0, 46), (2.5, 74, 1.5, 42)],
    10: [(0.0, 76, 2.0, 46), (2.0, 79, 2.0, 44)],
    11: [(0.0, 78, 4.0, 50)],
    12: [(1.5, 81, 2.5, 34)],
}


class Spur:
    def __init__(self, programm, kanal=0):
        self.ev = []          # (tick, prio, msg)
        self.k = kanal
        self.add(0, mido.Message("program_change", program=programm, channel=kanal), -2)

    def add(self, tick, msg, prio=0):
        self.ev.append((int(round(tick)), prio, msg))

    def note(self, tick, note, laenge, vel):
        self.add(tick, mido.Message("note_on", note=note, velocity=vel, channel=self.k), 1)
        self.add(tick + laenge, mido.Message("note_off", note=note, velocity=0, channel=self.k), -1)

    def cc(self, tick, nr, wert):
        self.add(tick, mido.Message("control_change", control=nr, value=int(max(0, min(127, wert))), channel=self.k), 0)

    def speichern(self, pfad):
        mid = mido.MidiFile(ticks_per_beat=PPQ)
        tr = mido.MidiTrack(); mid.tracks.append(tr)
        tr.append(mido.MetaMessage("set_tempo", tempo=TEMPO, time=0))
        tr.append(mido.MetaMessage("time_signature", numerator=4, denominator=4, time=0))
        letzt = 0
        for t, _, m in sorted(self.ev, key=lambda e: (e[0], e[1])):
            tr.append(m.copy(time=t - letzt)); letzt = t
        tr.append(mido.MetaMessage("end_of_track", time=PPQ))
        mid.save(pfad)


def B(beats):
    return beats * PPQ


def klavier():
    s = Spur(0)  # Acoustic Grand Piano
    s.cc(0, 7, 100); s.cc(0, 91, 0); s.cc(0, 93, 0)
    for i, (name, bass, quinte, rh, _) in enumerate(AKKORDE):
        t0 = i * BAR
        # Pedal: kurz vor Taktende lösen, 30 Ticks nach Taktbeginn neu treten (sauberer Akkordwechsel)
        if i < 11:
            s.cc(t0 + 30, 64, 127)
            s.cc(t0 + BAR - 20, 64, 0)
        if i in (0, 1, 2, 3):                      # luftig, gebrochen
            s.note(t0, bass, B(3.9), 52)
            s.note(t0 + B(1.0), quinte + 12, B(1), 34)
            s.note(t0 + B(1.5), rh[1], B(1), 32)
            s.note(t0 + B(3.0), rh[2], B(1), 30)
        elif i == 4:                                # aufsteigende Figur (Höhepunkt 12–15 s)
            s.note(t0, bass, B(3.9), 56)
            figur = [47, 50, 54, 57, 61, 62, 66, 69]
            for j, n in enumerate(figur):
                s.note(t0 + B(0.5 * j), n, B(0.6), 38 + j * 4)
        elif 5 <= i <= 10:                          # ruhiger Fluss (Achtel-Arpeggio)
            s.note(t0, bass, B(3.9), 54)
            s.note(t0 + B(2.0), quinte, B(1.9), 36)
            muster = [None, rh[0], rh[1], rh[2], rh[1], rh[2], rh[3] - 12 if rh[3] > 74 else rh[0], rh[1]]
            for j, n in enumerate(muster):
                if n is None:
                    continue
                s.note(t0 + B(0.5 * j), n, B(0.55), 30 + (4 if j % 2 == 0 else 0))
            if i == 10:
                pass
            if i == 10 or i == 9:
                pass
        if i == 10:                                 # A7sus4 -> A7 auf Zählzeit 3
            s.note(t0 + B(2.0), 61, B(1.9), 34)   # C#4 (Terz löst die Quarte)
            s.note(t0 + B(2.0), 67, B(1.9), 32)   # G4 (Septime)
        if i == 11:                                 # Auflösung: gerollter Tonika-Akkord ab 33,0 s
            s.cc(t0, 64, 127)
            s.note(t0, 26, B(7.5), 46)              # D1 (tiefe Fundament-Oktave, leise)
            s.note(t0, bass, B(7.5), 58)
            for j, n in enumerate([45, 54, 62, 66, 69]):
                s.note(t0 + 12 + j * 14, n, B(7.0), 44 - j * 2)
        # Melodie
        for pos, n, laenge, vel in MELODIE.get(i, []):
            s.note(t0 + B(pos), n, B(laenge), vel)
    s.cc(13 * BAR + B(1.5), 64, 0)              # Pedal erst ganz am Ende lösen
    return s


def streicher():
    s = Spur(49)  # String Ensemble 2 (weich, langsamer Einsatz)
    s.cc(0, 7, 100); s.cc(0, 91, 0); s.cc(0, 93, 0); s.cc(0, 11, 0)
    # Expression-Verlauf: 6 s ein, 12–15 s leicht mehr, 30–33 Spannung, ab 36 s weich raus
    punkte = [(2, 0), (2.4, 55), (3.5, 78), (4, 80), (5, 96), (5.5, 88), (6, 82), (10, 82),
              (11, 90), (12, 84), (13, 80), (14.4, 40), (14.9, 0)]
    for (tb, wert), (tb2, wert2) in zip(punkte, punkte[1:]):
        schritte = 24
        for k in range(schritte):
            f = k / schritte
            s.cc(tb * BAR + f * (tb2 - tb) * BAR, 11, wert + f * (wert2 - wert))
    for i, (_, bass, _, _, voic) in enumerate(AKKORDE):
        if voic is None:
            continue
        t0 = i * BAR
        laenge = BAR - 4 if i < 12 else int(BAR * 1.95)
        if i == 12:
            continue
        for n in voic:
            s.note(t0, n, laenge, 60)
        s.note(t0, bass + 12, laenge, 52)       # Cello-Lage
    return s


def celesta():
    s = Spur(8)  # Celesta – Glitzer im Höhepunkt
    s.cc(0, 7, 100); s.cc(0, 91, 0); s.cc(0, 93, 0)
    t5 = 4 * BAR
    for pos, n, vel in [(1.0, 78, 34), (1.75, 81, 36), (2.5, 85, 38), (3.0, 86, 40), (3.5, 90, 38),
                        (4.0, 93, 36), (4.75, 90, 30), (5.5, 86, 26)]:
        s.note(t5 + B(pos), n, B(1.0), vel)
    t12 = 11 * BAR
    for pos, n, vel in [(1.0, 86, 22), (2.0, 90, 20)]:
        s.note(t12 + B(pos), n, B(1.0), vel)
    return s


def rendern(spur, tmp, name):
    mid = os.path.join(tmp, name + ".mid")
    wav = os.path.join(tmp, name + ".wav")
    spur.speichern(mid)
    subprocess.run(["fluidsynth", "-ni", "-q", "-r", str(SR), "-g", "0.6",
                    "-R", "0", "-C", "0", "-F", wav, SF2, mid], check=True)
    x, sr = sf.read(wav, always_2d=True)
    assert sr == SR
    return x


def impulsantwort(rt60=2.6, laenge=3.2, vorverz=0.018, seed=7):
    """Selbst erzeugte Raum-Impulsantwort: frühe Reflexionen + dichtes, dunkler werdendes Rauschen."""
    rng = np.random.default_rng(seed)
    n = int(laenge * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    huelle = np.exp(-6.91 * t / rt60)
    for k in range(2):
        rausch = rng.standard_normal(n) * huelle
        # Frequenzabhängiges Abklingen: Mischung aus hell (früh) und dunkel (spät)
        dunkel = sosfilt(butter(2, 2500, "low", fs=SR, output="sos"), rausch)
        mix = np.clip(t / 0.8, 0, 1)
        ir[:, k] = rausch * (1 - mix) * 0.6 + dunkel * (0.4 + 0.6 * mix)
        for d, g in [(0.011, 0.5), (0.017, 0.35), (0.023, 0.3), (0.031, 0.22), (0.041, 0.18)]:
            ir[int((d + 0.003 * k) * SR), k] += g * (1 if rng.random() > 0.5 else -1)
    ir[: int(0.004 * SR)] = 0
    ir = np.concatenate([np.zeros((int(vorverz * SR), 2)), ir])
    ir *= np.linspace(1, 0, len(ir))[:, None] ** 0.3          # sauberes Ende
    ir = sosfilt(butter(2, 180, "high", fs=SR, output="sos"), ir, axis=0)
    return ir / np.sqrt((ir ** 2).sum(axis=0, keepdims=True))


def hall(x, ir, wet):
    y = np.stack([fftconvolve(x[:, 0], ir[:, 0]) * 0.7 + fftconvolve(x[:, 1], ir[:, 0]) * 0.3,
                  fftconvolve(x[:, 1], ir[:, 1]) * 0.7 + fftconvolve(x[:, 0], ir[:, 1]) * 0.3], axis=1)
    out = np.zeros((max(len(x), len(y)), 2))
    out[: len(x)] += x * (1 - wet * 0.5)
    out[: len(y)] += y * wet
    return out


def laenge(x, n):
    if len(x) >= n:
        return x[:n]
    return np.concatenate([x, np.zeros((n - len(x), 2))])


def main():
    n = int(round(DAUER * SR))
    with tempfile.TemporaryDirectory() as tmp:
        p = laenge(rendern(klavier(), tmp, "klavier"), n)
        st = laenge(rendern(streicher(), tmp, "streicher"), n)
        ce = laenge(rendern(celesta(), tmp, "celesta"), n)
    # Klavier etwas wärmer: sanftes Höhen-Shelf durch Tiefpass-Mischung
    warm = sosfilt(butter(2, 6500, "low", fs=SR, output="sos"), p, axis=0)
    p = 0.55 * p + 0.45 * warm
    st = sosfilt(butter(2, 5000, "low", fs=SR, output="sos"), st, axis=0)
    st = sosfilt(butter(1, 120, "high", fs=SR, output="sos"), st, axis=0)
    # Breite für Streicher (leichte Verzögerung rechts)
    d = int(0.012 * SR)
    st[:, 1] = np.concatenate([np.zeros(d), st[:-d, 1]])
    ir = impulsantwort()
    mix = laenge(hall(p * 1.0, ir, 0.32), n) + laenge(hall(st * 0.55, ir, 0.45), n) \
        + laenge(hall(ce * 0.55, ir, 0.55), n)
    # Sanftes Ende: ab 37,5 s cos-Ausblendung bis 40,5 s
    t = np.arange(n) / SR
    fade = np.ones(n)
    a, b = 37.5, DAUER
    m = t >= a
    fade[m] = 0.5 * (1 + np.cos(np.pi * (t[m] - a) / (b - a)))
    mix *= fade[:, None]
    # DC entfernen, normalisieren auf -1,5 dBFS Spitze (Sicherheitsabstand zu -1 dBFS)
    mix = sosfilt(butter(1, 25, "high", fs=SR, output="sos"), mix, axis=0)
    spitze = np.max(np.abs(mix))
    mix *= 10 ** (-1.5 / 20) / spitze
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    sf.write(ZIEL, mix.astype(np.float32), SR, subtype="PCM_24")
    print("geschrieben:", os.path.abspath(ZIEL), f"{n / SR:.3f} s")


if __name__ == "__main__":
    main()
