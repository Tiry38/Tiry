# Gemini-Rohdatei an vorgegebenen Satzgrenzen teilen (Schnitt am leisesten Punkt ±0,2 s)
import json,subprocess,sys,os,numpy as np
P=os.path.dirname(os.path.abspath(__file__))+'/..'; OUT=P+'/public/audio/sprache'
S=json.load(open(P+'/tools/sprecher.json')); keys=list(S)
grob=[float(x) for x in sys.argv[1:]]; assert len(grob)==len(keys)-1
roh=OUT+'/gemini-roh.wav'; sr=24000
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',roh,'-ar',str(sr),'-ac','1','-f','s16le','-'],capture_output=True).stdout,np.int16).astype(float)
def snap(t):
  w=int(0.02*sr); best=None
  for c in np.arange(t-0.2,t+0.2,0.01):
    i=int(c*sr); e=np.sqrt(np.mean(x[max(0,i-w):i+w]**2))
    if best is None or e<best[0]: best=(e,c)
  return best[1]
cuts=[0]+[snap(t) for t in grob]+[None]; D={}
for i,k in enumerate(keys):
  f=OUT+f'/{k}.wav'; a=['-ss',str(cuts[i])]+(['-to',str(cuts[i+1])] if cuts[i+1] else [])
  subprocess.run(['ffmpeg','-y','-v','error','-i',roh]+a+['-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000',f],check=True)
  d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
  D[k]={'d':round(d,2),'rate':1}; print(f'{k:8} {d:5.2f} / max {S[k]["max"]}', '⚠ zu lang' if d>S[k]['max']+0.3 else '')
json.dump(D,open(OUT+'/dauer.json','w'),indent=1)
