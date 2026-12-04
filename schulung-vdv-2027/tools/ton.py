"""Tonspur: Sprecher (build/stimme), leichte Hintergrundmusik (selbst synthetisiert, je Kapitel eigene Harmonie),
Mixkit-Soundeffekte (Mixkit Sound Effects Free License), Ducking unter der Stimme. Schreibt build/ton.wav und build/untertitel.srt."""
import json, os, sys, glob, subprocess, wave, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = os.path.join(ROOT, 'build'); SR = 48000
P = json.load(open(os.path.join(B, 'plan.json'))); T = P['T']; N = int((T + 1) * SR)
SFX = (glob.glob('/root/.claude/plugins/synced/*/*/assets/audio/sfx') or [''])[0]
VOR = 0.7
rng = np.random.default_rng(11)
def lade_wav(p):
    w = wave.open(p); return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
_c = {}
def sfx(name):
    if name not in _c:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SFX}/{name}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
        a = np.frombuffer(raw, np.float32).copy(); _c[name] = a / max(1e-6, np.abs(a).max())
    return _c[name]
def put(buf, t, sig, g=1.0, pan=0.0):
    i = int(t * SR); sig = sig[:max(0, len(buf) - i)]
    if i < 0 or not len(sig): return
    if buf.ndim == 1: buf[i:i + len(sig)] += sig * g; return
    buf[i:i + len(sig), 0] += sig * g * np.sqrt(.5 * (1 - pan)); buf[i:i + len(sig), 1] += sig * g * np.sqrt(.5 * (1 + pan))
def lpf(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))
nf = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------- Stimme + Untertitel ----------
voc = np.zeros(N, np.float32); subs = []
L = json.load(open(os.path.join(B, 'sprech.json'))); ZT = json.loads(open(os.path.join(B, 'zeiten.js')).read().split('=', 1)[1].rstrip().rstrip(';'))
for s in P['szenen']:
    z = ZT.get(s['id'])
    if not z: continue
    for k, b in enumerate(z['beats']):
        t = s['t0'] + VOR + b['t0']; a = lade_wav(os.path.join(B, 'stimme', b['datei'] + '.wav')); put(voc, t, a)
        subs.append((t, t + len(a) / SR, s['sprich'][k]))

# ---------- Musik: ruhig, modern, 96 BPM, je Kapitel eigene Akkordfolge ----------
bpm = 96; beat = 60 / bpm; bar = beat * 4
FOLGEN = [  # (Akkorde als MIDI-Töne)  ruhige Moll/Dur-Wechsel
  [[57, 64, 67, 72], [53, 60, 64, 69], [48, 55, 64, 67], [55, 62, 67, 71]],   # Am9 F C G
  [[50, 57, 62, 65], [46, 53, 62, 65], [53, 60, 64, 69], [48, 55, 64, 67]],   # Dm Bb F C
  [[52, 59, 64, 67], [48, 55, 64, 67], [55, 62, 67, 71], [50, 57, 62, 66]],   # Em C G D
]
mus = np.zeros((N, 2), np.float32)
kap_t = {}
for s in P['szenen']: kap_t.setdefault(s['kap'], s['t0'])
def kap_at(t):
    k = 0
    for kk, tt in kap_t.items():
        if t >= tt: k = max(k, kk)
    return k
quiz = [(s['t0'] + VOR + ZT[s['id']]['beats'][0]['t0'] + ZT[s['id']]['beats'][0]['d'], s['t0'] + VOR + ZT[s['id']]['beats'][1]['t0']) for s in P['szenen'] if s['typ'] == 'quiz' and s['id'] in ZT]
def in_quiz(t): return any(a - .5 <= t <= b for a, b in quiz)
tb = 0.0; k = 0
while tb < T:
    kap = kap_at(tb); F = FOLGEN[kap % 3]; ch = F[k % 4]; n = int((bar + 1.2) * SR); tt = np.arange(n) / SR
    pad = np.zeros(n)
    for m in ch:
        for det in (-0.06, 0.06): f = nf(m) * 2 ** (det / 12); pad += ((tt * f) % 1 * 2 - 1)
    pad = lpf(pad, 700 + 250 * np.sin(k * .7)) * 0.022 * np.minimum(1, tt / 1.0) * np.minimum(1, np.maximum(0, (bar + 1.2 - tt)) / 1.0)
    lvl = 0.35 if in_quiz(tb + bar / 2) else 1.0
    if tb > T - 8: lvl *= max(0, (T - tb) / 8)
    put(mus, tb, pad, lvl, -.25 if k % 2 else .25)
    # weiche Pluck-Arpeggios (Achtel), leise, ab Kapitel 1
    if kap >= 0:
        pat = [0, 2, 1, 3, 2, 1, 3, 2]
        for j in range(8):
            m = ch[pat[j]] + 12; nn = int(.5 * SR); t2 = np.arange(nn) / SR
            pl = (np.sin(2 * np.pi * nf(m) * t2) + .3 * np.sin(4 * np.pi * nf(m) * t2)) * np.exp(-t2 / .18) * np.minimum(1, t2 / .004)
            put(mus, tb + j * beat / 2, pl * 0.028 * lvl, 1.0, -.5 + j / 8)
    # Sub-Bass Grundton
    nb = int(bar * SR); t3 = np.arange(nb) / SR; bs = np.sin(2 * np.pi * nf(ch[0] - 12) * t3) * np.minimum(1, t3 / .08) * np.exp(-t3 / 3) * 0.06
    put(mus, tb, bs * lvl)
    # leiser Shaker auf Offbeats (nicht im Quiz)
    if lvl > .5:
        for j in range(4):
            ns = int(.06 * SR); sh = lpf(rng.standard_normal(ns), 9000) * np.exp(-np.arange(ns) / (.015 * SR)) * 0.012
            put(mus, tb + j * beat + beat / 2, sh, 1.0, .3)
    tb += bar; k += 1

# ---------- Soundeffekte ----------
fx = np.zeros((N, 2), np.float32)
for i, s in enumerate(P['szenen']):
    t0 = s['t0']
    if i > 0: put(fx, t0, sfx('transition/swoosh-slow'), .10, .2)
    if s['typ'] == 'kapitel': put(fx, t0 + .05, sfx('impact/bass-hit-short'), .22); put(fx, max(0, t0 - 1.2), sfx('riser/riser-cine')[: int(1.25 * SR)], .06)
    z = ZT.get(s['id']); 
    if not z: continue
    bt = [t0 + VOR + b['t0'] for b in z['beats']]
    if s['typ'] == 'optionen':
        for j, ok in enumerate(s['klick']):
            if ok and j + 1 < len(bt): put(fx, bt[j + 1] - .25, sfx('ui/switch-tap'), .35, .3)
    if s['typ'] == 'screenshot':
        for j in range(1, len(bt)): put(fx, bt[j] - .4, sfx('transition/sweep-short'), .07, .3)
    if s['typ'] in ('tafel', 'vergleich', 'warnung', 'merken', 'achse'):
        for j in range(1, len(bt)): put(fx, bt[j] - .15, sfx('ui/ui-click-tone'), .07, .2)
    if s['typ'] == 'quiz' and len(bt) > 1:
        a = bt[0] + z['beats'][0]['d'] + .3; e = bt[1] - .2; t = a
        while t < e - .3: put(fx, t, sfx('counter/clock-tick-single'), .18); t += 1.0
        put(fx, e, sfx('ui/chime-crystal'), .30)
    if s['typ'] == 'wandel' and len(bt) > 1: put(fx, bt[1] - .2, sfx('transition/air-woosh-deep'), .14); put(fx, bt[1], sfx('counter/clock-knob-spin'), .12)
    if s['typ'] == 'kunde' and len(bt) > 1: put(fx, bt[1] - .2, sfx('ui/ui-confirm-tone'), .10)

# ---------- Mischung mit Ducking ----------
K = int(.3 * SR); c = np.cumsum(np.concatenate([np.zeros(K), np.abs(voc), np.zeros(K)])); envv = (c[2 * K:] - c[:-2 * K])[:N] / (2 * K)
duck = 1 - np.clip(envv * 7, 0, .5)  # Musik unter der Stimme auf ~50 %
mix = mus * duck[:, None] * 0.9 + fx * 0.85 + voc[:, None] * 1.0
mix /= max(1e-6, np.abs(mix).max()) / .9
w = wave.open(os.path.join(B, 'ton.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
fmt = lambda s: f'{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{int(s % 60):02d},{int(s * 1000 % 1000):03d}'
open(os.path.join(B, 'untertitel.srt'), 'w').write('\n'.join(f'{k + 1}\n{fmt(a)} --> {fmt(b)}\n{x}\n' for k, (a, b, x) in enumerate(subs)))
print('ok', round(T / 60, 2), 'Min.,', len(subs), 'Untertitel')
