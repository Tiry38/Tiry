"""Hörprüfung: Spracherkennung (faster-whisper) hört jeden Sprecher-Abschnitt ab und vergleicht mit dem Drehbuch.
Meldet Abschnitte mit auffälligen Abweichungen (Aussprache-Fehler) -> build/hoerprobe.txt"""
import json, os, re, sys, difflib, subprocess, numpy as np
from faster_whisper import WhisperModel
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = os.path.join(ROOT, 'build')
L = json.load(open(os.path.join(B, 'sprech.json'))); import hashlib
m = WhisperModel(sys.argv[1] if len(sys.argv) > 1 else 'small', device='cpu', compute_type='int8'); BEAM = 5 if 'medium' in (sys.argv[1] if len(sys.argv) > 1 else '') else 1
norm = lambda s: re.sub(r'[^a-zäöüß0-9 ]', ' ', s.lower().replace('-', ' ')).split()
ZT = json.loads(open(os.path.join(B, 'zeiten.js')).read().split('=', 1)[1].rstrip().rstrip(';'))
out = []; nur = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
for x in L:
    if nur and x['id'] not in nur: continue
    h = ZT[x['id']]['beats'][x['beat']]['datei']
    au = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(B, 'stimme', h + '.wav'), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
    seg, _ = m.transcribe(au, language='de', beam_size=BEAM, initial_prompt='Velo de Ville, AEB, SEB, HUBe, Konfigurator, Bosch, Shimano, Kiox, Purion, Enviolo, Gates, Rohloff')
    hy = ' '.join(s.text for s in seg).strip(); a, b = norm(x['anzeige']), norm(hy)
    r = difflib.SequenceMatcher(None, a, b).ratio()
    diff = [f'{" ".join(a[i1:i2])} -> {" ".join(b[j1:j2])}' for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b).get_opcodes() if op != 'equal']
    out.append((r, x['id'], x['beat'], hy, diff)); print(f'{r:.2f} {x["id"]}.{x["beat"]} | {"; ".join(diff)[:220]}', flush=True)
out.sort()
open(os.path.join(B, 'hoerprobe.txt'), 'w').write('\n'.join(f'{r:.2f} {i}.{b}\n  gehört: {hy}\n  diff: {d}' for r, i, b, hy, d in out))
