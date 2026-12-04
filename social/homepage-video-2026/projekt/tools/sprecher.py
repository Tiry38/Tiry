import json,base64,subprocess,sys,urllib.request,os
P=os.path.dirname(os.path.abspath(__file__))+'/..'
S=json.load(open(P+'/tools/sprecher.json'))
OUT=P+'/public/audio/sprache'
def tts(text,rate):
  body={'input':{'text':text},'voice':{'languageCode':'de-DE','name':'de-DE-Chirp3-HD-Charon'},'audioConfig':{'audioEncoding':'LINEAR16','sampleRateHertz':48000,'speakingRate':rate}}
  r=urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize',json.dumps(body).encode(),{'Content-Type':'application/json','Authorization':'Bearer dummy'})
  return base64.b64decode(json.load(urllib.request.urlopen(r))['audioContent'])
def dur(f):
  return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
res={}
only=sys.argv[1:]
for k,v in S.items():
  if only and k not in only: continue
  rate=v.get('rate',1.0)
  for _ in range(4):
    raw=OUT+f'/{k}-roh.wav'; open(raw,'wb').write(tts(v['text'],rate))
    f=OUT+f'/{k}.wav'
    subprocess.run(['ffmpeg','-y','-v','error','-i',raw,'-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.05',f],check=True)
    d=dur(f)
    if d<=v['max'] or rate>=1.15: break
    rate=round(min(1.15,rate*d/v['max']+0.01),3)
  os.remove(raw); res[k]={'d':round(d,2),'rate':rate}; print(k,res[k],flush=True)
json.dump(res,open(OUT+'/dauer.json','w'),indent=1)
