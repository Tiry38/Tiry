"""Kodiert den Film: python3 tools/fertig.py <framesdir> <fps> <name>
-> ausgabe/<name>.mp4 (H.264, -14 LUFS), Kapitel einzeln, kapitel.txt (YouTube-Format), Untertitel."""
import json, os, subprocess, sys, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = os.path.join(ROOT, 'build'); A = os.path.join(ROOT, 'ausgabe'); os.makedirs(A, exist_ok=True)
F, FPS, NAME = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(os.path.join(B, 'plan.json'))); T = P['T']
KAP = ['Inhalt', 'So ist der Konfigurator aufgebaut', 'Neu 2027 auf einen Blick', 'AEB im Detail', 'HUBᵉ im Detail', 'SEB im Detail', 'Stolperfallen: Was sperrt was?', 'Lieferzeit, Preis, Gewicht lesen', 'Welches Rad für wen?', 'Zum Merken']
ks = {}
for s in P['szenen']: ks.setdefault(s['kap'], s['t0'])
zeiten = [ks[k] for k in sorted(ks)]
mm = lambda t: f'{int(t // 60)}:{int(t % 60):02d}'
open(os.path.join(A, 'kapitel.txt'), 'w').write('\n'.join(f'{mm(t)} {k:02d} · {KAP[k]}' for k, t in zip(sorted(ks), zeiten)) + '\n')
fk = ','.join(f'{t:.3f}' for t in zeiten[1:])
out = os.path.join(A, NAME + '.mp4')
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', FPS, '-i', os.path.join(F, 'f%06d.jpg'), '-i', os.path.join(B, 'ton.wav'), '-t', f'{T:.3f}',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-force_key_frames', fk, '-movflags', '+faststart',
  '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', out], check=True)
shutil.copy(os.path.join(B, 'untertitel.srt'), os.path.join(A, NAME + '.srt'))
for i, k in enumerate(sorted(ks)):
    a = zeiten[i]; e = zeiten[i + 1] if i + 1 < len(zeiten) else T
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-to', f'{e:.3f}', '-i', out, '-c', 'copy', os.path.join(A, f'{NAME}_Kapitel-{k:02d}.mp4')], check=True)
print('fertig', out, os.path.getsize(out) // 1_000_000, 'MB')
