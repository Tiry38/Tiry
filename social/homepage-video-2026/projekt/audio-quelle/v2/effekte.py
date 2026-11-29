#!/usr/bin/env python3
"""Einzel-Effekte v2: impact.wav (2,5 s), riser.wav (2,5 s, endet am Dateiende), tick.wav (0,12 s).
Reine Synthese (klaenge.py). Aufruf: python3 effekte.py"""
import os
import numpy as np
import soundfile as sf
from dsp import SR, make_ir, reverb, true_peak_limiter, true_peak_db, lufs, fade, hp_st
import klaenge as K

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "..", "..", "public", "audio", "v2")
os.makedirs(ZIEL, exist_ok=True)


def schreibe(name, y, peak_db):
    y = y / (np.max(np.abs(y)) + 1e-12) * 10 ** (peak_db / 20)
    y = true_peak_limiter(y, ceiling_db=min(-1.5, peak_db))
    sf.write(os.path.join(ZIEL, name), y.T, SR, subtype="PCM_24")
    print(f"{name}: {y.shape[1]/SR:.3f} s, True Peak {true_peak_db(y):.2f} dBTP")


# Einschlag
n = int(2.5 * SR)
dry, send = K.impact(length=2.5, size=1.0)
rev = reverb(send, make_ir(rt60=2.2, length=2.5), hp_fc=200)
imp = dry + rev[:, :n] * 0.3
imp = hp_st(imp, 22)
imp[:, -int(0.3 * SR):] *= fade(int(0.3 * SR), "out")
schreibe("impact.wav", imp, -1.0)

# Riser – letzter Sample = Dateiende, kein Hall-Nachlauf
r = K.riser(2.5)
schreibe("riser.wav", r, -3.0)

# UI-Klick – sehr dezent
schreibe("tick.wav", K.tick(0.12), -12.0)
