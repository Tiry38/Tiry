// Live-Herbstallee ohne Seiteninhalt, Maus fährt deutlich nach links/rechts (Parallaxe, Laub-Wind, Schärfe)
const {open,rec,easeIO}=require('./cap');const fs=require('fs');
const css='body *{visibility:hidden!important}';
const hideAll=p=>p.evaluate(()=>{const cs=[...document.querySelectorAll('canvas')].sort((a,b)=>b.getBoundingClientRect().width*b.getBoundingClientRect().height-a.getBoundingClientRect().width*a.getBoundingClientRect().height);const bg=cs[0];
 for(const e of document.querySelectorAll('body *')){if(e===bg)continue;if(bg&&e.contains(bg)){e.style.setProperty('visibility','hidden','important');continue;}e.style.setProperty('opacity','0','important');e.style.setProperty('visibility','hidden','important');}
 if(bg)bg.style.setProperty('visibility','visible','important');});
(async()=>{const c=await open({w:1080,h:1920,dpr:1,url:'https://www.velo-center.de/',css});const p=c.p;
const K=[[0,540,1000],[0.3,540,1000],[2.0,110,1120],[4.4,970,840],[6.2,560,980]];
const at=s=>{for(let i=0;i<K.length-1;i++){const [t0,x0,y0]=K[i],[t1,x1,y1]=K[i+1];if(s<=t1){const e=easeIO((s-t0)/(t1-t0));return [x0+(x1-x0)*e,y0+(y1-y0)*e]}}return [K[K.length-1][1],K[K.length-1][2]]};
await hideAll(p);const log=[];await p.mouse.move(540,1000);
await rec(c,'allee-maus',6.5*30,async t=>{if(Number.isInteger(t)&&t%20===0)await hideAll(p);const [x,y]=at(t/30);await p.mouse.move(x,y);if(Number.isInteger(t))log.push([+x.toFixed(1),+y.toFixed(1)]);});
fs.writeFileSync('../public/clips/allee-maus.json',JSON.stringify(log));
await c.b.close();})();
