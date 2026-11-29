#!/usr/bin/env python3
"""Zerschneidet die gestaltete Seite in Bildstuecke fuer die Mail: Knopf-Flaechen = eigene verlinkte Zellen,
Animationen = eigene GIF-Zellen. Ergebnis: mail/ (HTML + Bilder flach)."""
import json, os, glob, subprocess, urllib.parse, html, shutil
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
HP='https://www.velo-center.de/'
LEA={'jr':'https://www.jobrad.org/','bl':'https://www.bikeleasing.de/','bb':'https://www.businessbike.de/','dd':'https://www.deutsche-dienstrad.de/',
     'cb':'https://company-bike.com/','km':'https://www.kazenmaier.de/','lb':'https://www.lease-a-bike.de/','er':'https://www.eurorad.de/','rd':'https://radimdienst.de/'}
def res(h):
    if h=='' : return HP
    if h.startswith('#'): return HP+'#'+urllib.parse.quote(h[1:],safe='=~-')
    if h.startswith('WA:'): return 'https://wa.me/491635343133?text='+urllib.parse.quote(h[3:])
    if h=='MAPS': return 'https://www.google.com/maps/search/?api=1&query=Velocenter+Hessert+Hartmannstra%C3%9Fe+25+76744+W%C3%B6rth+am+Rhein'
    if h.startswith('LEA:'): return LEA[h[4:]]
    return h
L=json.load(open('out/layout.json')); H=L['H']; W=640
r=lambda v:int(round(v))
# Streifengrenzen auf Vielfache von 4 px: Outlook bei 125/150/175 % Skalierung ohne 1-px-Lücken
f4=lambda v:4*int(v//4); c4=lambda v:min(H,4*int(-(-v//4)))
links=[dict(x0=max(0,r(a['x'])),y0=f4(r(a['y'])),x1=min(W,r(a['x']+a['w'])),y1=c4(r(a['y']+a['h'])),href=res(a['href']),txt=a['txt']) for a in L['links']]
ex0=lambda v:0 if v<80 else v; ex1=lambda v:W if W-v<80 else v  # schmale Ränder neben Animationen in die Animation nehmen
anims=[dict(x0=ex0(r(a['x'])),y0=f4(r(a['y'])),x1=ex1(r(a['x']+a['w'])),y1=c4(r(a['y']+a['h'])),ox0=r(a['x']),ox1=r(a['x']+a['w']),oy0=r(a['y']),oy1=r(a['y']+a['h']),name=a['name']) for a in L['anims']]
anims.sort(key=lambda a:(a['x1']-a['x0'])*(a['y1']-a['y0']))  # kleinste Zone zuerst (Hinweis im Kopfbild)
HIN=lambda n:n.startswith('snow') or n in ('leaf','gt','zu','board','p0','p1','p2','p3','p4','p5')
ys=sorted({0,H}|{v for a in links+anims for v in (a['y0'],a['y1'])})
st=Image.open('out/static.png').convert('RGB')
shutil.rmtree('mail',ignore_errors=True);os.makedirs('mail');shutil.copy('out/fuss-logo.png','mail/fuss-logo.png');[shutil.copy(f'out/so-{k}.png',f'mail/so-{k}.png') for k in ('fb','ig','wa','hp')]
# GIF-Frames je Animation laden (2x -> 1x)
AF={}
for a in anims:
    fs=sorted(glob.glob(f"out/fr-{a['name']}/*.png"))
    HI=HIN(a['name']); w,h=a['ox1']-a['ox0'],a['oy1']-a['oy0']; base=st.crop((a['x0']*2,a['y0']*2,a['x1']*2,a['y1']*2))
    def ext(im):  # Bild der Original-Zone in die auf 4 px erweiterte Zone setzen (Rand aus der Standansicht)
        b=base.copy(); b.paste(im.resize((2*w,2*h),Image.LANCZOS),(2*(a['ox0']-a['x0']),2*(a['oy0']-a['y0']))); return b if HI else b.resize((a['x1']-a['x0'],a['y1']-a['y0']),Image.LANCZOS)
    AF[a['name']]=[ext(Image.open(f).convert('RGB')) for f in fs]
rows=[];n=0;alts=[]
def cover(c,x0,y0,x1,y1): return c['x0']<=x0 and c['y0']<=y0 and c['x1']>=x1 and c['y1']>=y1
for yi in range(len(ys)-1):
    y0,y1=ys[yi],ys[yi+1]
    if y1-y0<1: continue
    inb=[a for a in links+anims if a['y0']<y1 and a['y1']>y0]
    xs=sorted({0,W}|{v for a in inb for v in (a['x0'],a['x1']) if 0<v<W})
    cells=[]
    # Spalten bestimmen; schmale Füllzellen (< 80 px, ohne Link/Animation) mit dem Nachbarn verschmelzen.
    # Gmail (Android) setzt sehr schmale Zellen verschoben/verzerrt zusammen.
    seg=[]
    for xi in range(len(xs)-1):
        x0,x1=xs[xi],xs[xi+1]
        seg.append([x0,x1,next((a for a in anims if cover(a,x0,y0,x1,y1)),None),next((l for l in links if cover(l,x0,y0,x1,y1)),None)])
    ch=True
    while ch and len(seg)>1:
        ch=False
        for i,sg in enumerate(seg):
            if sg[2] is None and sg[3] is None and sg[1]-sg[0]<80:
                nb=[j for j in (i-1,i+1) if 0<=j<len(seg) and seg[j][2] is None]
                if not nb: continue
                st_nb=[j for j in nb if seg[j][3] is None]
                j=(st_nb or nb)[0]
                if j<i: seg[j][1]=sg[1]
                else: seg[j][0]=sg[0]
                del seg[i]; ch=True; break
    for x0,x1,an,ln in seg:
        n+=1
        if an:
            fr=AF[an['name']]; box=(x0-an['x0'],y0-an['y0'],x1-an['x0'],y1-an['y0'])
            if HIN(an['name']): box=tuple(2*v for v in box)
            seq=[f.crop(box) for f in fr]
            once=an['name'] not in ('hero','gt','leaf','deal') and not an['name'].startswith('snow')
            if once: seq=[seq[-1]]+seq+[seq[-1]]
            dur=[40 if an['name']=='zu' else 50 if an['name'] in ('gt','deal') else (40 if an['name'] in ('hero','leaf') else (50 if an['name'].startswith('snow') else 80))]*len(seq)
            if once: dur[0]=60; dur[-1]=1800
            pal=seq[0].quantize(colors=255,method=Image.MEDIANCUT,dither=Image.Dither.NONE)
            if an['name'] in ('leaf','deal','gt','zu'):
                import numpy as np
                b0=np.asarray(seq[0]).astype(np.float32);ns=[seq[0]]
                if an['name']=='deal':  # Schleife: Startzustand = Endzustand eines ersten Durchlaufs, kein Sprung am Ende
                    for f in seq:
                        f=np.asarray(f).astype(np.float32);m=(np.abs(f-b0).sum(2)>18);b0=np.where(m[...,None],f,b0)
                    ns=[];src=seq
                else: src=seq[1:]
                for f in src:
                    f=np.asarray(f).astype(np.float32);m=(np.abs(f-b0).sum(2)>18)
                    b0=np.where(m[...,None],f,b0);ns.append(Image.fromarray(b0.astype('uint8')))
                seq=ns
            if an['name']=='hero':  # nahtlose Schleife: Ende blendet in den Anfang, kein Ruck
                import numpy as np
                F=[np.asarray(f).astype(np.float32) for f in seq]; Lh=len(F)//2
                cf=[F[k+Lh]*(1-k/Lh)+F[k]*(k/Lh) for k in range(Lh)]
                b0=cf[0];ns=[Image.fromarray(b0.astype('uint8'))]
                for f in cf[1:]:
                    m=(np.abs(f-b0).sum(2)>12)
                    b0=np.where(m[...,None],f,b0)          # Aenderungen bleiben stehen: kein Flackern, keine Stufen
                    ns.append(Image.fromarray(b0.astype('uint8')))
                seq=ns
            dz=Image.Dither.NONE
            if an['name']=='zu':  # k-means-Palette ohne Raster: kleine Datei, ruhige Flächen
                from kmpal import kmeans_pal
                C=kmeans_pal([seq[i] for i in range(0,len(seq),max(1,len(seq)//6))]);pal=Image.new('P',(1,1));pal.putpalette(list(C.flatten())+[0,0,0])
            if an['name']=='deal':  # eigene k-means-Palette + festes Bayer-Raster: keine Farbstufen, kein Flimmern
                import numpy as np
                from kmpal import kmeans_pal,bayer
                C=kmeans_pal([seq[i] for i in range(0,len(seq),max(1,len(seq)//4))]);pal=Image.new('P',(1,1));pal.putpalette(list(C.flatten())+[0,0,0])
                BY=bayer(seq[0].size[1],seq[0].size[0],12 if an['name']=='deal' else 6)
                seq=[Image.fromarray(np.clip(np.asarray(s).astype(np.float32)+BY,0,255).astype('uint8')) for s in seq]
            if an['name'] in ('gt','board') or an['name'] in ('p0','p1','p2','p3','p4','p5'):  # Fehlerstreuung gegen Farbversatz zum Umfeld; unveränderte Pixel behalten ihren Index (kein Flimmern)
                import numpy as np
                pal=seq[0].quantize(colors=255,method=Image.MEDIANCUT,dither=Image.Dither.NONE)
                qq=[s.quantize(palette=pal,dither=Image.Dither.FLOYDSTEINBERG) for s in seq];out=[qq[0]];prev=np.asarray(qq[0])
                for k in range(1,len(seq)):
                    ch=np.abs(np.asarray(seq[k]).astype(int)-np.asarray(seq[k-1]).astype(int)).sum(2)>0
                    cur=np.where(ch,np.asarray(qq[k]),prev).astype('uint8');o=Image.fromarray(cur,'P');o.putpalette(qq[0].getpalette());out.append(o);prev=cur
                q=out
            else: q=[s.quantize(palette=pal,dither=dz) for s in seq]
            if an['name']=='zu':
                import numpy as np
                qq,dd=[q[0]],[dur[0]]
                for k in range(1,len(q)):
                    if np.array_equal(np.asarray(q[k]),np.asarray(qq[-1])): dd[-1]+=dur[k]
                    else: qq.append(q[k]); dd.append(dur[k])
                q,dur=qq,dd
            fn=f'n{n:03d}.gif'; q[0].save('mail/_t.gif',save_all=True,append_images=q[1:],duration=dur,loop=0,disposal=1)
            subprocess.run(['gifsicle','-O3','--lossy='+('0' if an['name'].startswith('snow') or an['name']=='gt' else '40' if an['name']=='zu' else '20' if an['name'] in ('board','p0','p1','p2','p3','p4','p5') else ('20' if an['name']=='deal' else '60' if an['name']=='leaf' else ('80' if an['name']=='hero' else '85'))),'-o','mail/'+fn,'mail/_t.gif'],check=True); os.remove('mail/_t.gif')
        else:
            fn=f'n{n:03d}.jpg'; st.crop((x0*2,y0*2,x1*2,y1*2)).save('mail/'+fn,quality=70,subsampling=0,optimize=True,progressive=True)
        cells.append(dict(x0=x0,x1=x1,fn=fn,href=ln['href'] if ln else None,alt=(ln['txt'] if ln else '')))
    rows.append(dict(y0=y0,y1=y1,cells=cells))
json.dump(rows,open('out/rows.json','w'),indent=0)
print('Zeilen',len(rows),'Bilder',n)
