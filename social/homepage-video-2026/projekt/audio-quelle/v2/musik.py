#!/usr/bin/env python3
"""Musik v2 für das Homepage-Reel (70 s + 2 s Ausklang = 72 s), 96 BPM, 4/4, F-Moll.

Reine Synthese (dsp.py / klaenge.py). Erzeugt ../../public/audio/v2/musik.wav (48 kHz, 24 bit, Stereo).
Aufruf:  python3 musik.py
"""
import os
import numpy as np
import soundfile as sf
from dsp import (SR, interp_auto, interp_lin, hp_st, lp_st, hp, lp, ping_pong, make_ir, reverb,
                 compressor, true_peak_limiter, lufs, true_peak_db, add, fade, pan)
import klaenge as K

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "..", "..", "public", "audio", "v2", "musik.wav")

BPM = 96
BEAT = 60 / BPM          # 0,625 s
BAR = 4 * BEAT           # 2,5 s
S16 = BEAT / 4           # 0,15625 s = 7500 Samples
DUR = 72.0
# Schnittzeiten (Video 70 s)
T_AKZENT = 27.5   # kleiner Akzent (Laub-Übergang)
T_RUHIG = 42.5    # ab hier zurückgenommen
T_BEWEGT = 52.5   # wieder etwas mehr Bewegung (Marken-Szene)
T_R3 = 60.0       # Riser 3
T_B3 = 62.5       # Bääm 3
T_FADE = 68.0     # Ausblenden bis Dateiende
N = int(DUR * SR)
ZIEL_LUFS = -15.0

# ---------------------------------------------------------------- Harmonie (je 2 Takte = 5 s)
# Name: (Pad-Töne, Bass-Grundton, Arpeggio-Töne)
AKK = {
    "Fm9":    ([53, 56, 60, 67, 72], 29, [65, 68, 72, 75, 79]),   # F Ab C G C   (i add9)
    "Dbmaj9": ([49, 56, 60, 63, 65], 25, [61, 65, 68, 72, 75]),   # Db Ab C Eb F (VI maj9)
    "Abadd9": ([51, 56, 60, 63, 70], 32, [63, 68, 70, 72, 75]),   # Eb Ab C Eb Bb (III add9)
    "Ebsus2": ([51, 58, 63, 65, 70], 27, [63, 65, 70, 75, 77]),   # Eb Bb Eb F Bb (VII sus2)
    "Bbm9":   ([49, 53, 56, 60, 65], 34, [61, 65, 68, 72, 77]),   # Db F Ab C F  (iv m9)
    "Ebsus4": ([51, 56, 58, 63, 65], 27, [63, 68, 70, 75, 80]),   # Eb Ab Bb Eb F (VII sus4)
    "Fend":   ([41, 48, 53, 56, 60, 67, 72], 29, [65, 68, 72, 79, 84]),
}
FORM = [  # (start, ende, akkord)
    (0.0, 5.0, "Fm9"), (5.0, 10.0, "Dbmaj9"),
    (10.0, 15.0, "Fm9"), (15.0, 20.0, "Dbmaj9"), (20.0, 25.0, "Abadd9"), (25.0, 30.0, "Ebsus2"),
    (30.0, 35.0, "Fm9"), (35.0, 40.0, "Dbmaj9"), (40.0, 42.5, "Ebsus2"),
    (42.5, 47.5, "Bbm9"), (47.5, 52.5, "Abadd9"), (52.5, 57.5, "Dbmaj9"), (57.5, 60.0, "Bbm9"),
    (60.0, 62.5, "Ebsus4"), (62.5, 72.0, "Fend"),
]


def akkord_bei(t):
    for a, b, name in FORM:
        if a <= t < b:
            return name
    return FORM[-1][2]


def S(t):
    return int(round(t * SR))


def main():
    pad = np.zeros((2, N))
    bass = np.zeros((2, N))
    arp = np.zeros(N)
    drums = np.zeros((2, N))
    kickbus = np.zeros((2, N))
    fx = np.zeros((2, N))
    fx_send = np.zeros((2, N))

    # ------------------------------------------------------------ Fläche
    for i, (a, b, name) in enumerate(FORM):
        töne = AKK[name][0]
        att = 0.35 if a in (0.0, T_B3) else (0.9 if a != 10.0 else 0.25)
        dur = b - a
        rel = 1.6 if b < DUR else 0.3
        for m in töne:
            add(pad, K.pad_note(m, dur, att=att, rel=rel, vel=1.0), S(a))
    # Filter-Automation (Hz): öffnet ab 2,5 s, Riser 7,5–10, Groove, ruhig ab 42,5, Riser 60–62,5, Schluss
    cut = interp_auto([(0, 420), (2.5, 480), (7.5, 2200), (9.95, 5200), (10.0, 2600), (25, 3300),
                       (T_RUHIG, 3300), (T_RUHIG + 0.3, 1500), (T_BEWEGT, 2000), (T_R3 - 0.1, 2600),
                       (T_B3 - 0.05, 6000), (T_B3, 4200), (T_B3 + 3.5, 2600), (DUR, 900)], N)
    pad = np.stack([K.lp24(pad[0], cut, 0.75), K.lp24(pad[1], cut, 0.75)])
    pad = hp_st(pad, 140, 0.7)
    pad_gain = interp_lin([(0, 0.85), (10, 0.85), (10.01, 0.7), (T_RUHIG, 0.7), (T_RUHIG + 0.3, 0.9),
                           (T_R3, 0.9), (T_B3, 1.0), (DUR, 1.0)], N)
    pad *= pad_gain

    # ------------------------------------------------------------ Bass
    def bass_events():
        ev = []
        # 0–2,5 s: leiser Puls in Vierteln
        for k in range(4):
            ev.append((k * BEAT, 0.22, 0.25, BEAT * 0.55))
        # 2,5 s bis Bääm 3: Achtel
        acc = [1.0, 0.72, 0.86, 0.72, 0.95, 0.72, 0.86, 0.8]
        t = BAR
        k = 0
        while t < T_B3 - 1e-6:
            # Atempause vor den Einschlägen: letzter Achtel vor 10 s und vor Bääm 3 frei
            if not (10 - BEAT / 2 - 1e-6 <= t < 10 or T_B3 - BEAT / 2 - 1e-6 <= t < T_B3):
                lev = 1.0
                if t < 7.5:
                    lev = 0.55 + 0.35 * (t - 2.5) / 5
                elif t < 10:
                    lev = 0.9
                elif T_RUHIG <= t < T_BEWEGT:
                    lev = 0.8
                elif T_BEWEGT <= t < T_R3:
                    lev = 0.9
                bright = 0.5 if t < 10 else (0.8 if T_RUHIG <= t < T_R3 else 1.0)
                ev.append((t, acc[k % 8] * lev, bright, BEAT / 2 * 0.78))
            t += BEAT / 2
            k += 1
        return ev

    for t, vel, bright, length in bass_events():
        name = akkord_bei(t + 1e-6)
        m = AKK[name][1]
        # letzte Achtel jedes Takts eine Oktave höher (Bewegung)
        step = int(round((t % BAR) / (BEAT / 2)))
        mm = m + 12 if (step == 7 and t >= 10) else m
        add(bass, K.bass_note(mm, length, vel=vel, bright=bright, sub=0.6 if mm != m else 1.0), S(t))
    # Schlusston (Bääm 3) als langer Sub-Ton
    add(bass, K.bass_note(29, 2.0, vel=0.6, bright=0.25, rel=3.5), S(T_B3))

    # ------------------------------------------------------------ Arpeggio (Sechzehntel)
    MUSTER = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1]
    t = BAR
    k = 0
    while t < DUR - 1e-6:
        name = akkord_bei(t + 1e-6)
        töne = AKK[name][2]
        m = töne[MUSTER[k % 16]]
        if t < 7.5:
            vel = 0.25 + 0.6 * (t - 2.5) / 5
            bright = 0.35 + 0.4 * (t - 2.5) / 5
        elif t < 10:
            vel, bright = 0.85, 0.75 + 0.25 * (t - 7.5) / 2.5
        elif t < T_RUHIG:
            vel, bright = 1.0, 1.0
        elif t < T_BEWEGT:
            vel, bright = 0.85, 0.8
        elif t < T_R3:
            vel, bright = 0.95, 0.95
        elif t < T_B3:
            vel, bright = 0.95, 1.1
        else:
            # Nachhall nach Bääm 3: nur noch die ersten zwei Takte, ausdünnend
            if t > T_B3 + 5.0:
                break
            vel = 0.7 * (1 - (t - T_B3) / 5.5)
            bright = 0.7
            if k % 2:
                t += S16
                k += 1
                continue
        acc = 1.0 if k % 4 == 0 else (0.8 if k % 2 == 0 else 0.68)
        add_arp = K.pluck_note(m, vel=vel * acc, bright=bright)
        i = S(t)
        n = min(len(add_arp), N - i)
        arp[i:i + n] += add_arp[:n]
        t += S16
        k += 1
    arp = hp(arp, 200, 0.7)
    arp_st = np.stack([arp, arp]) * 0.9 + ping_pong(arp, 3 * S16, fb=0.42, taps=8, damp=3200) * 0.75

    # ------------------------------------------------------------ Lead ab 25 s
    B = BEAT
    phrase = {   # Startzeit: [(Schlag, Ton, Dauer in Schlägen)]
        25.0: [(0.5, 70, 0.5), (1, 75, 1.5), (2.5, 77, 0.5), (3, 79, 3), (6, 77, 1), (7, 75, 1)],
        30.0: [(0, 72, 3), (3, 75, 0.5), (3.5, 77, 0.5), (4, 79, 2), (6, 80, 2)],
        35.0: [(0, 77, 4), (4, 75, 1), (5, 72, 1), (6, 68, 2)],
        40.0: [(0, 75, 2), (2, 77, 2)],
        42.5: [(0, 73, 4), (4, 72, 4)],
        47.5: [(0, 68, 3), (3, 72, 1), (4, 75, 4)],
        52.5: [(0, 77, 2), (2, 75, 1.5), (4, 72, 2), (6, 77, 2)],
        57.5: [(0, 73, 3), (3, 72, 1)],
    }
    notes = []
    for t0, ph in phrase.items():
        v = 0.75 if t0 >= T_RUHIG else 1.0
        for b0, m, d in ph:
            notes.append((t0 + b0 * B, m, d * B, v))
    lead = K.lead_line(notes, N)
    lead = hp(lead, 220, 0.7)
    lead_st = pan(lead, 0.0) + ping_pong(lead, 2 * BEAT * 0.75, fb=0.3, taps=5, damp=2500) * 0.35

    # ------------------------------------------------------------ Schlagzeug 10 s bis Riser 3
    kicks = []
    for b in range(int(10 / BEAT), int(round(T_R3 / BEAT))):
        t = b * BEAT
        beat_in_bar = b % 4
        if t < T_RUHIG - 1e-6:
            kicks.append((t, 1.0 if beat_in_bar == 0 else 0.9))
        elif t >= T_BEWEGT - 1e-6 and beat_in_bar in (0, 2):
            kicks.append((t, 0.75))          # ab 52,5 s halbierte Kick (Marken-Szene, mehr Bewegung)
    for t, v in kicks:
        add(kickbus, K.kick(v), S(t))
    # Hi-Hats: Achtel, Offbeats lauter; ab 25 s leise Sechzehntel dazu
    for s16 in range(int(10 / S16), int(round(T_R3 / S16))):
        t = s16 * S16
        pos = s16 % 4
        v = 0
        dec = 0.03
        if pos == 2:
            v, dec = 0.55, 0.05          # Offbeat-Achtel
        elif pos == 0 and (t < T_RUHIG or t >= T_BEWEGT):
            v = 0.28
        elif pos in (1, 3) and 25 <= t < T_RUHIG:
            v = 0.14
        if T_RUHIG <= t < T_BEWEGT:
            v *= 0.5 if t < 47.5 else 0.65
        elif T_BEWEGT <= t < T_R3:
            v *= 0.75
        if v:
            v *= 1 + 0.06 * K.RNG.standard_normal()
            add(drums, K.hat(v, dec, p=0.25 if pos == 2 else -0.2), S(t))
    # Clap/Rim leise auf 2 und 4
    for b in range(int(10 / BEAT), int(round(T_RUHIG / BEAT))):
        if b % 4 in (1, 3):
            t = b * BEAT
            add(drums, K.clap(0.32) if t >= 20 else K.rim(0.3), S(t))
    for b in range(int(round(T_BEWEGT / BEAT)), int(round(T_R3 / BEAT))):
        if b % 4 == 3:
            add(drums, K.rim(0.22), S(b * BEAT))

    # Sidechain-Ducking (sanft) von der Kick auf Bass und Fläche
    duck = np.ones(N)
    tt = np.arange(int(0.3 * SR)) / SR
    shape = 1 - np.exp(-tt / 0.004)
    shape = shape * np.exp(-tt / 0.11)
    for t, v in kicks:
        i = S(t)
        n = min(len(tt), N - i)
        duck[i:i + n] = np.minimum(duck[i:i + n], 1 - 0.55 * v * shape[:n] / shape.max())
    bass *= duck
    pad *= 1 - (1 - duck) * 0.4
    arp_st *= 1 - (1 - duck) * 0.25

    # ------------------------------------------------------------ Einschläge, Riser, Akzent
    for t0, size, ch, g in [(0.0, 1.0, (41, 48, 53, 56, 60, 67), 1.5),
                            (10.0, 1.0, (41, 48, 53, 56, 60, 67), 1.6),
                            (T_B3, 1.6, (29, 41, 48, 53, 56, 60, 67, 72), 2.0)]:
        dry, send = K.impact(length=4.0 if t0 > 50 else 2.5, size=size, chord=ch)
        add(fx, dry * g, S(t0))
        add(fx_send, send * g, S(t0))
    for t_end in (10.0, T_B3):
        r = K.riser(2.5)
        add(fx, r * 0.9, S(t_end) - r.shape[1])
        add(fx_send, r * 0.15, S(t_end) - r.shape[1])
    # kleiner Akzent bei 27,5 s (Laub-Übergang): Whoosh mit Spitze genau bei 27,5 s + leiser Mini-Einschlag
    wh, spitze = K.whoosh()
    add(fx, wh * 0.55, S(T_AKZENT) - spitze)
    add(fx_send, wh * 0.4, S(T_AKZENT) - spitze)
    dry, send = K.impact(length=1.5, size=0.35, chord=(53, 60, 65, 67))
    add(fx, dry * 0.35, S(T_AKZENT))
    add(fx_send, send * 0.3, S(T_AKZENT))

    # ------------------------------------------------------------ Hall
    ir = make_ir(rt60=2.7, length=4.5)
    ir_s = make_ir(rt60=0.9, length=1.5, seed=3)
    send = pad * 0.35 + arp_st * 0.45 + lead_st * 0.5 + fx_send * 0.8
    rev = reverb(send, ir, wet=1.0, hp_fc=200)
    room = reverb(drums * 0.6, ir_s, wet=1.0, hp_fc=300)

    # ------------------------------------------------------------ Mischung
    mix = (pad * 0.32 + bass * 0.34 + arp_st * 0.26 + lead_st * 0.22 + kickbus * 0.55 + drums * 0.22
           + fx * 0.6 + rev * 0.2 + room * 0.06)
    mix = hp_st(mix, 24, 0.7)
    # Spannungsbogen: ab 42,5 s zurückgenommen, ab 52,5 s wieder etwas mehr, mit dem Riser hoch
    bogen = interp_lin([(0, 1.0), (T_RUHIG - 0.05, 1.0), (T_RUHIG + 0.05, 0.72), (T_BEWEGT, 0.75),
                        (T_BEWEGT + 1.5, 0.82), (T_R3 - 0.1, 0.85), (T_B3 - 0.05, 1.0), (DUR, 1.0)], N)
    mix *= bogen
    # Ausblenden ab 68 s bis 72 s
    a = S(T_FADE)
    mix[:, a:] *= fade(N - a, "out")
    # Bus: sanfte Kompression, leichte Sättigung, Limiter → Ziel-Lautheit
    mix = compressor(mix, thresh_db=-20, ratio=1.8, att_ms=25, rel_ms=220)
    pre = mix / (np.max(np.abs(mix)) + 1e-9)
    gain_db = 0.0
    for _ in range(4):
        x = pre * 10 ** (gain_db / 20)
        y = true_peak_limiter(x, ceiling_db=-1.5)
        l = lufs(y)
        gr = 20*np.log10(np.max(np.abs(x))+1e-9) + 1.5
        print(f"  Verstärkung {gain_db:+.2f} dB -> {l:.2f} LUFS (Limiter max. ca. {gr:.1f} dB)")
        gain_db += ZIEL_LUFS - l
        gain_db = min(gain_db, 14)
    out = y
    out[:, -int(0.02 * SR):] *= fade(int(0.02 * SR), "out")
    print(f"Lautheit {lufs(out):.2f} LUFS, True Peak {true_peak_db(out):.2f} dBTP, "
          f"Spitze {20*np.log10(np.max(np.abs(out))):.2f} dBFS, Länge {out.shape[1]/SR:.3f} s")
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    sf.write(ZIEL, out.T, SR, subtype="PCM_24")
    # Stems für die Prüfung (nicht im public-Ordner)
    stem = os.path.join(HIER, "pruefung")
    os.makedirs(stem, exist_ok=True)
    np.save(os.path.join(stem, "kick_zeiten.npy"), np.array([k[0] for k in kicks]))


if __name__ == "__main__":
    main()
