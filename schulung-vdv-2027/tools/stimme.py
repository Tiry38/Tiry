"""Spricht alle Abschnitte aus build/sprech.json mit Google Chirp 3 HD Charon (Tempo 0.9).
Tiry-Regel: am Stück, nicht Satz für Satz – je Szene EINE Anfrage (input.markup, Abschnitte mit [pause long] getrennt),
danach an den längsten Pausen in die Abschnitte geteilt (Plausibilitätsprüfung über das Sprechtempo).
Schreibt build/stimme/<hash>.wav und build/zeiten.js (Beat-Zeiten je Szene, relativ zum ersten Wort)."""
import json, hashlib, os, sys, base64, io, wave, time, urllib.request, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = os.path.join(ROOT, 'build'); os.makedirs(os.path.join(B, 'stimme'), exist_ok=True)
VOICE, RATE, SR = 'de-DE-Chirp3-HD-Charon', 0.9, 48000
GAP = 0.55  # Atempause zwischen zwei Abschnitten einer Szene
def synth(text, markup=False):
    body = json.dumps({'input': {'markup' if markup else 'text': text}, 'voice': {'languageCode': 'de-DE', 'name': VOICE}, 'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': SR, 'speakingRate': RATE}}).encode()
    for v in range(4):
        try:
            req = urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize', body, {'Content-Type': 'application/json', 'Authorization': 'Bearer dummy'})
            d = json.load(urllib.request.urlopen(req, timeout=120)); w = wave.open(io.BytesIO(base64.b64decode(d['audioContent'])))
            return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
        except Exception as e:
            print('Wiederholung', v, e); time.sleep(2 + v * 3)
    raise SystemExit('Sprecher nicht erreichbar')
def trim(a):
    i = np.where(np.abs(a) > 0.004)[0]
    return a if len(i) == 0 else a[max(0, i[0] - int(.02 * SR)): min(len(a), i[-1] + int(.08 * SR))]
def save(p, a):
    w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
def load(p):
    w = wave.open(p); return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
def teile(a, n, laengen):
    if n == 1: return [(0, len(a))]
    f = int(.02 * SR); m = len(a) // f; rms = np.sqrt((a[:m * f].reshape(m, f) ** 2).mean(1)); leise = rms < 0.008
    P = []; st = -1
    for i, l in enumerate(list(leise) + [False]):
        if l and st < 0: st = i
        if not l and st >= 0:
            if (i - st) * .02 >= .3 and st > 0: P.append((st * f, i * f))
            st = -1
    if len(P) < n - 1: raise ValueError('zu wenig Pausen')
    # wie velo-film/src/tts-gemini.js: Pausen wählen, die lang sind UND nahe an der erwarteten Stelle (Textlänge) liegen
    T = len(a); ges = sum(laengen); erw = list(np.cumsum(laengen)[:-1] / ges * T)
    kost = lambda k, g: (((P[g][0] + P[g][1]) / 2 - erw[k]) / T * 12) ** 2 - (P[g][1] - P[g][0]) / SR * 1.6
    INF = 1e18; D = [[INF] * len(P) for _ in range(n - 1)]; V = [[-1] * len(P) for _ in range(n - 1)]
    for g in range(len(P)): D[0][g] = kost(0, g)
    for k in range(1, n - 1):
        best, bi = INF, -1
        for g in range(len(P)):
            if g > 0 and D[k - 1][g - 1] < best: best, bi = D[k - 1][g - 1], g - 1
            if bi >= 0: D[k][g] = best + kost(k, g); V[k][g] = bi
    g = min(range(len(P)), key=lambda i: D[n - 2][i])
    if D[n - 2][g] >= INF: raise ValueError('keine Teilung')
    W = []
    for k in range(n - 2, -1, -1): W.insert(0, P[g]); g = V[k][g]
    G = [0] + [(x + y) // 2 for x, y in W] + [len(a)]
    teile_ = [(G[i], G[i + 1]) for i in range(n)]
    tempo = sum(laengen) / (len(a) / SR)
    for (x, y), l in zip(teile_, laengen):
        r = l / max(.2, (y - x) / SR) / tempo
        if r < .35 or r > 2.8: raise ValueError(f'Tempo passt nicht ({r:.2f})')
    return teile_
import re, difflib
_wm = None
def teile_asr(a, xs):
    """Grenzen per Spracherkennung: erkannte Wörter mit dem Drehbuch abgleichen, Schnitt in die Pause zwischen den Abschnitten."""
    global _wm
    if _wm is None:
        from faster_whisper import WhisperModel; _wm = WhisperModel('small', device='cpu', compute_type='int8')
    a16 = a[:len(a) // 3 * 3].reshape(-1, 3).mean(1).astype(np.float32)
    seg, _ = _wm.transcribe(a16, language='de', beam_size=1, word_timestamps=True)
    norm = lambda w: re.sub(r'[^a-zäöüß0-9]', '', w.lower())
    rec = [(norm(w.word), w.start, w.end) for sg in seg for w in sg.words if norm(w.word)]
    ziel, grenz = [], []
    for x in xs:
        grenz.append(len(ziel)); ziel += [norm(w) for w in re.split(r'[\s\-]+', x['anzeige']) if norm(w)]
    sm = difflib.SequenceMatcher(None, ziel, [r[0] for r in rec], autojunk=False); paar = {}
    for bl in sm.get_matching_blocks():
        for k in range(bl.size): paar[bl.a + k] = bl.b + k
    f = int(.02 * SR); m = len(a) // f; rms = np.sqrt((a[:m * f].reshape(m, f) ** 2).mean(1))
    G = [0]
    for gb in grenz[1:]:
        vor = max([paar[i] for i in paar if i < gb], default=None); nach = min([paar[i] for i in paar if i >= gb], default=None)
        if vor is None or nach is None: raise ValueError('Abgleich unvollständig')
        t0, t1 = rec[vor][2], rec[nach][1]
        if t1 <= t0: t1 = t0 + .05
        i0, i1 = int(t0 / .02), max(int(t0 / .02) + 1, int(t1 / .02))
        j = i0 + int(np.argmin(rms[i0:i1 + 1])) if i1 > i0 else i0
        # Mitte der leisen Strecke um j
        l = j; r = j
        while l > i0 and rms[l - 1] < .01: l -= 1
        while r < min(i1, m - 1) and rms[r + 1] < .01: r += 1
        G.append(int((l + r) / 2 * f))
    G.append(len(a))
    if any(G[i + 1] - G[i] < SR * .4 for i in range(len(G) - 1)): raise ValueError('Abschnitt zu kurz')
    return [(G[i], G[i + 1]) for i in range(len(xs))]
L = json.load(open(os.path.join(B, 'sprech.json'))); Z = {}
from collections import OrderedDict
SZ = OrderedDict()
for x in L: SZ.setdefault(x['id'], []).append(x)
for sid, xs in SZ.items():
    h = hashlib.sha1(('am-stueck2|' + VOICE + str(RATE) + '|'.join(x['sprech'] for x in xs)).encode()).hexdigest()[:12]
    pfade = [os.path.join(B, 'stimme', f'{h}_{i}.wav') for i in range(len(xs))]
    if not all(os.path.exists(p) for p in pfade):
        markup = ' [pause long] '.join(x['sprech'].replace('[', '(').replace(']', ')') for x in xs)
        for versuch in range(3):
            roh = synth(markup, True)
            try: tl = teile_asr(roh, xs) if len(xs) > 1 else [(0, len(roh))]; break
            except ValueError as e: print('Teilung', sid, versuch, e); tl = None
        if tl is None: raise SystemExit(f'Szene {sid} ließ sich nicht teilen')
        for (x0, x1), p in zip(tl, pfade): save(p, trim(roh[x0:x1]))
        print('Szene', sid, len(xs), 'Abschnitte', round(len(roh) / SR, 1), 's', flush=True)
    for i, x in enumerate(xs): x['datei'] = f'{h}_{i}'
for x in L:
    h = x['datei']; p = os.path.join(B, 'stimme', h + '.wav')
    d = len(load(p)) / SR; z = Z.setdefault(x['id'], {'beats': [], 't': 0.0})
    t = z['t'] + (x['pause'] if z['beats'] else 0)
    z['beats'].append({'t0': round(t, 3), 'd': round(d, 3), 'datei': h}); z['t'] = t + d + GAP
for z in Z.values(): del z['t']
open(os.path.join(B, 'zeiten.js'), 'w').write('window.ZEITEN = ' + json.dumps(Z) + ';\n')
print('Sprache gesamt', round(sum(b['d'] for z in Z.values() for b in z['beats']) / 60, 1), 'Min.')
