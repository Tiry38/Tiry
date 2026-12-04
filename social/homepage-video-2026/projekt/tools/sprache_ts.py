import json
S=json.load(open('tools/sprecher.json')); D=json.load(open('public/audio/sprache/dauer.json'))
segs=[{'k':k,'from':round(v['start']*30),'len':round(D[k]['d']*30)} for k,v in S.items()]
open('src/sprache.ts','w').write('// automatisch aus tools/sprecher.json\nexport const SPRACHE: {k: string; from: number; len: number}[] = '+json.dumps(segs)+';\n')
