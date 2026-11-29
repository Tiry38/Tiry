// Fassung 2b: echte Bedienung ab Kontaktseite (keine Räder) → Auf Lager → „HUBe“ (bestellt) → „Every“ (im Laden) → Details → Anfrage „Probefahrt“
// Suchbegriffe per insertText (kein Zwischenstand mit älteren Modellen im Raster). Menü wird per Skript geklickt (keine Hover-Vorschau mit Zufallsrad).
const {open,rec,easeIO}=require('./cap');const fs=require('fs');
const F=30;
(async()=>{const c=await open({dpr:1.5,url:'https://www.velo-center.de/#kontakt'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
const pos=fn=>p.evaluate(fn);
const nav=await pos(()=>{const a=[...document.querySelectorAll('a')].find(e=>/^Auf Lager/.test(e.textContent.trim())&&e.offsetParent);const r=a.getBoundingClientRect();return [r.x+r.width*0.4,r.y+r.height/2]});
const path=[];let M=[1150,600];
const go=(t0,t1,x1,y1)=>{const last=path.length?path[path.length-1]:[0,0,M[0],M[1],M[0],M[1]];path.push([t0,t1,last[4],last[5],x1,y1]);};
const at=s=>{let x=M[0],y=M[1];if(path.length){x=path[0][2];y=path[0][3];}for(const [t0,t1,x0,y0,x1,y1] of path){if(s<t0)break;const e=easeIO((s-t0)/(t1-t0));x=x0+(x1-x0)*e;y=y0+(y1-y0)*e;}return [x,y]};
go(0.8,2.2,nav[0],nav[1]);
const done={},ev=[],log=[];const once=async(k,s,t,fn)=>{if(s>=t&&!done[k]){done[k]=1;await fn();ev.push([k,+s.toFixed(2)])}};
const q=()=>pos(()=>{const r=document.querySelector('#lgQ').getBoundingClientRect();return [r.x+90,r.y+r.height/2]});
let sq,card,btn,chip;
await rec(c,'v2-lager',30.5*F,async t=>{const s=t/F;
  await once('klickMenue',s,2.5,async()=>{await p.evaluate(()=>{const a=[...document.querySelectorAll('a')].find(e=>/^Auf Lager/.test(e.textContent.trim())&&e.offsetParent);a.click()});});
  await once('plan1',s,5.0,async()=>{sq=await q();const so=await pos(()=>{const b=[...document.querySelectorAll('button')].find(e=>/SONDERANGEBOTE/i.test(e.textContent)&&e.offsetParent);if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width*0.45,r.y+r.height/2]});
     if(so)go(5.2,6.6,so[0],so[1]);go(7.8,8.9,sq[0],sq[1]);});
  await once('klickSuche',s,9.0,async()=>{await p.mouse.click(sq[0],sq[1]);});
  await once('textHUBe',s,9.35,async()=>{await p.keyboard.insertText('HUBe');});
  if(s>=9.8&&s<11.8){await p.evaluate(y=>scrollTo(0,y),Math.round(560*easeIO((s-9.8)/2)));}
  await once('plan2',s,11.8,async()=>{card=await pos(()=>{const a=[...document.querySelectorAll('article.lgc')].find(e=>e.offsetParent);const r=a.getBoundingClientRect();return [r.x+r.width*0.45,r.y+34]});go(11.9,13.0,card[0],card[1]);sq=await q();go(13.6,14.4,sq[0],sq[1]);});
  await once('klickSuche2',s,14.5,async()=>{await p.mouse.click(sq[0],sq[1],{clickCount:3});});
  await once('textEvery',s,14.8,async()=>{await p.keyboard.insertText('Every');});
  await once('plan3',s,15.2,async()=>{card=await pos(()=>{const a=[...document.querySelectorAll('article.lgc')].find(e=>e.offsetParent);const r=a.getBoundingClientRect();return [r.x+r.width*0.5,r.y+r.height*0.38]});go(15.3,16.6,card[0],card[1]);});
  await once('klickKarte',s,17.4,async()=>{await p.mouse.click(card[0],card[1]);});
  await once('plan4',s,18.2,async()=>{const r=await pos(()=>{const b=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&/verfügbar/.test(e.textContent)).map(e=>{const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]});return b[0]||null});if(r)go(18.4,19.6,r[0],r[1]);});
  if(s>=20.6&&s<23.0){await p.evaluate(v=>{const e=document.querySelector('.lgm-info');if(e)e.scrollTop=(e.scrollHeight-e.clientHeight)*v},easeIO((s-20.6)/2.4));}
  await once('plan5',s,23.0,async()=>{btn=await pos(()=>{const b=[...document.querySelectorAll('button,a')].find(e=>e.offsetParent&&/Dieses Rad anfragen/i.test(e.textContent));if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width*0.5,r.y+r.height/2]});if(btn)go(23.0,23.9,btn[0],btn[1]);});
  await once('klickAnfragen',s,24.1,async()=>{if(btn)await p.mouse.click(btn[0],btn[1]);});
  await once('plan6',s,25.0,async()=>{chip=await pos(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.offsetParent&&e.textContent.trim()==='Probefahrt');if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});if(chip)go(25.0,25.9,chip[0],chip[1]);});
  await once('klickProbefahrt',s,26.1,async()=>{if(chip)await p.mouse.click(chip[0],chip[1]);});
  await once('plan7',s,26.8,async()=>{const w=await pos(()=>{const b=[...document.querySelectorAll('button,a')].find(e=>e.offsetParent&&/PER WHATSAPP SENDEN/i.test(e.textContent));if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width*0.5,r.y+r.height/2]});if(w)go(27.0,28.2,w[0],w[1]);});
  const [x,y]=at(s);
  if(s<0.8||s>6.0)await p.mouse.move(x,y);else await p.mouse.move(1150,600); // echte Maus bleibt vom Menü weg (Hover-Vorschau zeigt Zufallsräder)
  if(Number.isInteger(t))log.push([+x.toFixed(1),+y.toFixed(1)]);
});
fs.writeFileSync('../public/clips/v2-lager-maus.json',JSON.stringify({maus:log,ev}));
console.log('Ereignisse',JSON.stringify(ev));
console.log('Formular',await p.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&/Kaufen|Reservieren|Probefahrt/.test(e.textContent)).map(e=>e.textContent.trim()+':'+e.className).join(' / ')));
await c.b.close();})();
