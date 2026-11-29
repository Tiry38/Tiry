// Fassung 2: eine durchgehende, echte Bedienung der Lager-Seite (Desktop 1920×1080), Mausbahn wird mitgeschrieben
const {open,rec,easeIO,hideNotice}=require('./cap');const fs=require('fs');
const F=30;
(async()=>{const c=await open({dpr:1.5,url:'https://www.velo-center.de/#dreirad'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
const pos=async(fn)=>p.evaluate(fn);
const nav=await pos(()=>{const a=[...document.querySelectorAll('a')].find(e=>/^Auf Lager/.test(e.textContent.trim())&&e.offsetParent);const r=a.getBoundingClientRect();return [r.x+r.width*0.4,r.y+r.height/2]});
let M=[1150,560];const log=[];const ev=[];
const path=[]; // [t0,t1,x0,y0,x1,y1]
const go=(t0,t1,x1,y1)=>{const last=path.length?path[path.length-1]:[0,0,M[0],M[1],M[0],M[1]];path.push([t0,t1,last[4],last[5],x1,y1]);};
const at=s=>{let x=path.length?path[0][2]:M[0],y=path.length?path[0][3]:M[1];for(const [t0,t1,x0,y0,x1,y1] of path){if(s<t0)break;const e=easeIO((s-t0)/(t1-t0));x=x0+(x1-x0)*e;y=y0+(y1-y0)*e;}return [x,y]};
// Plan (Sekunden)
go(1.2,2.8,nav[0],nav[1]);
const done={};const once=async(k,s,t,fn)=>{if(s>=t&&!done[k]){done[k]=1;await fn();ev.push([k,+s.toFixed(2)])}};
let Y=0,detail=null,closeBtn=null,anfr=null,searchXY=null,cardXY=null,scrollTarget=0;
await rec(c,'v2-lager',31*F,async t=>{const s=t/F;
  await once('klickMenue',s,3.0,async()=>{await p.evaluate(()=>{const a=[...document.querySelectorAll('a')].find(e=>/^Auf Lager/.test(e.textContent.trim())&&e.offsetParent);a.click()});});
  await once('posSuche',s,6.0,async()=>{searchXY=await pos(()=>{const r=document.querySelector('#lgQ').getBoundingClientRect();return [r.x+90,r.y+r.height/2]});
     const so=await pos(()=>{const b=[...document.querySelectorAll('button')].find(e=>/SONDERANGEBOTE/i.test(e.textContent)&&e.offsetParent);if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width*0.45,r.y+r.height/2]});
     if(so)go(6.3,7.6,so[0],so[1]);go(8.6,9.8,searchXY[0],searchXY[1]);});
  await once('klickSuche',s,10.0,async()=>{await p.mouse.click(searchXY[0],searchXY[1]);});
  for(const [i,ch] of [...'Every'].entries()) await once('tipp'+i,s,10.3+i*0.18,async()=>{await p.keyboard.type(ch);});
  if(s>=12.0&&s<14.0){Y=Math.round(560*easeIO((s-12)/2));await p.evaluate(y=>scrollTo(0,y),Y);}
  await once('posKarte',s,14.0,async()=>{cardXY=await pos(()=>{const a=[...document.querySelectorAll('article.lgc')].find(e=>e.offsetParent);const r=a.getBoundingClientRect();return [r.x+r.width*0.5,r.y+r.height*0.38]});go(14.1,15.4,cardXY[0],cardXY[1]);});
  await once('klickKarte',s,16.4,async()=>{await p.mouse.click(cardXY[0],cardXY[1]);});
  await once('posDetail',s,17.4,async()=>{const r=await pos(()=>{const b=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&/Größe|cm|H \d/.test(e.textContent)).map(e=>{const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2,e.textContent.trim().slice(0,20)]});return b});
     detail=r;const tgt=r&&r.length?r[0]:[1300,500];go(17.6,18.8,tgt[0],tgt[1]);});
  if(s>=20.0&&s<23.0){await p.evaluate(v=>{const e=document.querySelector('.lgm-info');if(e)e.scrollTop=(e.scrollHeight-e.clientHeight)*v},easeIO((s-20)/3));}
  await once('posAnfrage',s,23.0,async()=>{anfr=await pos(()=>{const b=[...document.querySelectorAll('button,a')].find(e=>e.offsetParent&&/Dieses Rad anfragen/i.test(e.textContent));if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width*0.5,r.y+r.height/2]});if(anfr)go(23.0,24.2,anfr[0],anfr[1]);});
  await once('posZu',s,25.0,async()=>{closeBtn=await pos(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.offsetParent&&(/^[×✕x]$/.test(e.textContent.trim())||/schließen/i.test(e.getAttribute('aria-label')||'')));if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});if(closeBtn)go(25.0,25.8,closeBtn[0],closeBtn[1]);});
  await once('klickZu',s,26.0,async()=>{if(closeBtn)await p.mouse.click(closeBtn[0],closeBtn[1]);else await p.keyboard.press('Escape');});
  await once('posSuche2',s,26.4,async()=>{searchXY=await pos(()=>{const r=document.querySelector('#lgQ').getBoundingClientRect();return [r.x+90,r.y+r.height/2]});go(26.4,27.2,searchXY[0],searchXY[1]);});
  await once('klickSuche2',s,27.3,async()=>{await p.mouse.click(searchXY[0],searchXY[1],{clickCount:3});await p.keyboard.press('Backspace');});
  for(const [i,ch] of [...'HUBe'].entries()) await once('tipp2'+i,s,27.6+i*0.18,async()=>{await p.keyboard.type(ch);});
  await once('posKarte2',s,28.8,async()=>{const k=await pos(()=>{const a=[...document.querySelectorAll('article.lgc')].find(e=>e.offsetParent);if(!a)return null;const r=a.getBoundingClientRect();return [r.x+r.width*0.4,r.y+40]});if(k)go(28.9,30.0,k[0],k[1]);});
  const [x,y]=at(s);M=[x,y];if(s<1.0||s>7.0)await p.mouse.move(x,y);else await p.mouse.move(1150,560); // echte Maus bleibt vom Menü weg
  if(Number.isInteger(t))log.push([+x.toFixed(1),+y.toFixed(1)]);
});
fs.writeFileSync('../public/clips/v2-lager-maus.json',JSON.stringify({maus:log,ev}));
console.log('Ereignisse',JSON.stringify(ev));
const vis=await p.evaluate(()=>[...document.querySelectorAll('article.lgc')].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\n/g,' | ').slice(0,120)));console.log('Karten Ende',JSON.stringify(vis));
await c.b.close();})();
