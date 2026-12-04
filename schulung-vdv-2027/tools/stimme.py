"""Spricht alle Abschnitte aus build/sprech.json mit Google Chirp 3 HD Charon (Tempo 0.9), Cache je Text.
Schreibt build/stimme/<hash>.wav und build/zeiten.js (Beat-Zeiten je Szene, relativ zum ersten Wort)."""
import json, hashlib, os, sys, base64, io, wave, time, urllib.request, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = os.path.join(ROOT, 'build'); os.makedirs(os.path.join(B, 'stimme'), exist_ok=True)
VOICE, RATE, SR = 'de-DE-Chirp3-HD-Charon', 0.9, 48000
GAP = 0.55  # Atempause zwischen zwei Abschnitten einer Szene
def synth(text):
    body = json.dumps({'input': {'text': text}, 'voice': {'languageCode': 'de-DE', 'name': VOICE}, 'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': SR, 'speakingRate': RATE}}).encode()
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
L = json.load(open(os.path.join(B, 'sprech.json'))); Z = {}
for i, x in enumerate(L):
    h = hashlib.sha1(f'{VOICE}|{RATE}|{x["sprech"]}'.encode()).hexdigest()[:16]; p = os.path.join(B, 'stimme', h + '.wav'); x['datei'] = h
    if not os.path.exists(p): save(p, trim(synth(x['sprech']))); print(f'{i + 1}/{len(L)} {x["id"]}.{x["beat"]}', flush=True)
    d = len(load(p)) / SR; z = Z.setdefault(x['id'], {'beats': [], 't': 0.0})
    t = z['t'] + (x['pause'] if z['beats'] else 0)
    z['beats'].append({'t0': round(t, 3), 'd': round(d, 3), 'datei': h}); z['t'] = t + d + GAP
for z in Z.values(): del z['t']
open(os.path.join(B, 'zeiten.js'), 'w').write('window.ZEITEN = ' + json.dumps(Z) + ';\n')
print('Sprache gesamt', round(sum(b['d'] for z in Z.values() for b in z['beats']) / 60, 1), 'Min.')
