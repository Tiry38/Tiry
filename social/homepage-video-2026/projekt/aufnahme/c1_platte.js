// Hintergrund-Platte: dieselbe Live-Herbstallee der Seite, nur ohne Seiteninhalt (Inhalt im Aufnahme-Browser unsichtbar)
const {open,rec,easeIO}=require('./cap');
const css='body *{visibility:hidden!important}';
const hideAll=p=>p.evaluate(()=>{const cs=[...document.querySelectorAll('canvas')].sort((a,b)=>b.getBoundingClientRect().width*b.getBoundingClientRect().height-a.getBoundingClientRect().width*a.getBoundingClientRect().height);const bg=cs[0];
 for(const e of document.querySelectorAll('body *')){if(e===bg)continue;if(bg&&e.contains(bg)){e.style.setProperty('visibility','hidden','important');continue;}e.style.setProperty('opacity','0','important');e.style.setProperty('visibility','hidden','important');}
 if(bg)bg.style.setProperty('visibility','visible','important');});
(async()=>{const c=await open({w:1080,h:1920,dpr:1,url:'https://www.velo-center.de/',css});const p=c.p;
await hideAll(p);await p.mouse.move(540,700);
if(!process.env.NUR_NASS)await rec(c,'allee',14*30,async t=>{const s=t/30;if(Number.isInteger(t)&&t%20===0)await hideAll(p);await p.mouse.move(540+260*Math.sin(s*0.35),760+120*Math.sin(s*0.21+1));});
await rec(c,'allee-nass',10*30,async t=>{const s=t/30;if(Number.isInteger(t)&&t%10===0)await hideAll(p);await p.mouse.move(540+120*Math.sin(s*0.4),800);await p.evaluate(y=>scrollTo(0,y),3000*easeIO(s/3.2));});
await c.b.close();})();
