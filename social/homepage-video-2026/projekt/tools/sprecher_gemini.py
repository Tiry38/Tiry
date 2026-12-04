# Gemini-Stimme (G4 = de-de-csagent-3, G5 = de-de-advisor-6) – EINE Anfrage für alle Sätze.
# Aufruf: python3 tools/sprecher_gemini.py [G4|G5]   danach: python3 tools/sprache_ts.py  und rendern.
import json,base64,subprocess,sys,urllib.request,os,re
P=os.path.dirname(os.path.abspath(__file__))+'/..'
S=json.load(open(P+'/tools/sprecher.json')); OUT=P+'/public/audio/sprache'
VOICE={'G4':'de-de-csagent-3','G5':'de-de-advisor-6'}[(sys.argv[1:] or ['G4'])[0]]
STIL=('warm, friendly and energetic, natural like a local bike shop owner showing his new website to a friend, '
      'with an audible smile, clear and punchy for a short social video, not like an advertisement')
LEX=[(r'Velo-?Center|Velocenter|velo-center','Velo-Sennter')]
def lex(t):
  for a,b in LEX: t=re.sub(a,b,t)
  return t
keys=list(S); text=' <long pause> '.join(lex(S[k]['text']) for k in keys)
body={'input':[{'type':'user_input','content':[{'type':'text','text':text,'annotations':[{'type':'speech_metadata','style':STIL}]}]}],
      'response_format':{'type':'audio'},'generation_config':{'speech_config':[{'voice':VOICE}]}}
data=None
for model in ['gemini-3.8-flash-tts','gemini-3.8-flash-lite-tts']:
  body['model']=model
  try:
    r=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/interactions',json.dumps(body).encode(),{'Content-Type':'application/json','x-goog-api-key':'dummy'})
    j=json.load(urllib.request.urlopen(r,timeout=300))
    for st in j.get('steps',[]):
      for c in st.get('content',[]):
        if c.get('data'): data=base64.b64decode(c['data'])
    if data: print('Modell',model); break
  except Exception as e: print(model,'Fehler:',e)
if not data: sys.exit('keine Audiodaten (Kontingent?)')
roh=OUT+'/gemini-roh.wav'
if data[:4]==b'RIFF': open(roh,'wb').write(data)
else:
  open(roh+'.pcm','wb').write(data)
  subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar','24000','-ac','1','-i',roh+'.pcm',roh],check=True); os.remove(roh+'.pcm')
# an den längsten Pausen teilen
log=subprocess.run(['ffmpeg','-i',roh,'-af','silencedetect=n=-40dB:d=0.35','-f','null','-'],capture_output=True,text=True).stderr
st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)]; en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
gaps=sorted(sorted(zip(st,en),key=lambda g:g[0]-g[1])[:len(keys)-1])
if len(gaps)<len(keys)-1: sys.exit(f'nur {len(gaps)} Pausen gefunden – von Hand prüfen: {roh}')
cuts=[0]+[(a+b)/2 for a,b in gaps]+[None]
D={}
for i,k in enumerate(keys):
  f=OUT+f'/{k}.wav'; a=['-ss',str(cuts[i])]+(['-to',str(cuts[i+1])] if cuts[i+1] else [])
  subprocess.run(['ffmpeg','-y','-v','error','-i',roh]+a+['-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000',f],check=True)
  d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
  D[k]={'d':round(d,2),'rate':1}; print(k,D[k], '⚠ zu lang' if d>S[k]['max']+0.3 else '')
json.dump(D,open(OUT+'/dauer.json','w'),indent=1)
