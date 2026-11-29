// Fassung 3, Aufnahme A: Kontakt → Menü „Auf Lager“ (Skript-Klick, keine Zufalls-Vorschau) → Lager → Bestand durchscrollen (nur aktuelle Modelle; Filter unsichtbar gesetzt)
const {open,rec,easeIO}=require('./cap');const fs=require('fs');const F=30;
(async()=>{const c=await open({dpr:1.5,url:'https://www.velo-center.de/#kontakt'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
const pos=fn=>p.evaluate(fn);
const nav=await pos(()=>{const a=[...document.querySelectorAll('a')].find(e=>/^Auf Lager/.test(e.textContent.trim())&&e.offsetParent);const r=a.getBoundingClientRect();return [r.x+r.width*0.4,r.y+r.height/2]});
const path=[];let M=[1150,600];
const go=(t0,t1,x1,y1)=>{const last=path.length?path[path.length-1]:[0,0,M[0],M[1],M[0],M[1]];path.push([t0,t1,last[4],last[5],x1,y1]);};
const at=s=>{let x=M[0],y=M[1];if(path.length){x=path[0][2];y=path[0][3];}for(const [t0,t1,x0,y0,x1,y1] of path){if(s<t0)break;const e=easeIO((s-t0)/(t1-t0));x=x0+(x1-x0)*e;y=y0+(y1-y0)*e;}return [x,y]};
go(0.8,2.2,nav[0],nav[1]);
const done={},ev=[],log=[];const once=async(k,s,t,fn)=>{if(s>=t&&!done[k]){done[k]=1;await fn();ev.push([k,+s.toFixed(2)])}};
let Ymax=3000,Y0=560;
await rec(c,'v3-a',18.5*F,async t=>{const s=t/F;
  await once('klickMenue',s,2.5,async()=>{await p.evaluate(()=>{const a=[...document.querySelectorAll('a')].find(e=>/^Auf Lager/.test(e.textContent.trim())&&e.offsetParent);a.click()});});
  await once('plan1',s,5.0,async()=>{const so=await pos(()=>{const b=[...document.querySelectorAll('button')].find(e=>/SONDERANGEBOTE/i.test(e.textContent)&&e.offsetParent);if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width*0.45,r.y+r.height/2]});if(so)go(5.2,6.6,so[0],so[1]);go(7.4,8.6,900,620);});
  await once('filter',s,7.6,async()=>{const r=await p.evaluate(()=>{const i=document.querySelector('#lgQ');i.value='2027';i.dispatchEvent(new Event('input',{bubbles:true}));i.value='';const a=[...document.querySelectorAll('article.lgc')].filter(e=>e.offsetParent);const l=a[a.length-1].getBoundingClientRect();return [a.length,l.bottom+scrollY]});console.log('Karten',r[0]);Ymax=Math.round(r[1]-1000);go(9.0,16.5,1400,560);});
  if(s>=8.6&&s<17.2){await p.evaluate(y=>scrollTo(0,y),Math.round(Ymax*easeIO((s-8.6)/8.6)));}
  const [x,y]=at(s);
  if(s<0.8||s>6.0)await p.mouse.move(x,y);else await p.mouse.move(1150,600);
  if(Number.isInteger(t))log.push([+x.toFixed(1),+y.toFixed(1)]);
});
fs.writeFileSync('../public/clips/v3-a-maus.json',JSON.stringify({maus:log,ev,Ymax}));
console.log('Ereignisse',JSON.stringify(ev),'Ymax',Ymax);
const names=await p.evaluate(()=>[...document.querySelectorAll('article.lgc')].filter(e=>e.offsetParent).map(e=>e.innerText.split('\n').slice(0,3).join(' ')));console.log(JSON.stringify(names));
await c.b.close();})();
