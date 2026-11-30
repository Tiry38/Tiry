// Velo-TV (16:9): Live-Herbstallee ohne Seiteninhalt + Termin-Übergang, beides 1920×1080
const {open,rec,easeIO}=require('./cap');
const which=process.argv[2];
const hideAll=p=>p.evaluate(()=>{const g=document.getElementById('hg');
 for(const e of document.querySelectorAll('body *')){if(g&&(e===g||g.contains(e)))continue;if(g&&e.contains(g)){e.style.setProperty('visibility','hidden','important');continue;}e.style.setProperty('opacity','0','important');e.style.setProperty('visibility','hidden','important');}
 if(g){g.style.setProperty('visibility','visible','important');}});
(async()=>{
 if(which==='allee'){const c=await open({dpr:1,url:'https://www.velo-center.de/'});const p=c.p;await hideAll(p);
  await rec(c,'tv-allee',12*30,async t=>{const s=t/30;if(Number.isInteger(t)&&t%20===0)await hideAll(p);await p.mouse.move(960+420*Math.sin(s*0.33),560+120*Math.sin(s*0.21+1));});
  await rec(c,'tv-nass',8*30,async t=>{const s=t/30;if(Number.isInteger(t)&&t%10===0)await hideAll(p);await p.mouse.move(960+200*Math.sin(s*0.4),600);await p.evaluate(y=>scrollTo(0,y),3000*easeIO(s/3.2));});
  await c.b.close();}
 if(which==='explo'){const c=await open({dpr:1,url:'https://www.velo-center.de/#dreirad'});const p=c.p;let done=false;
  await rec(c,'tv-explo',6*30,async t=>{if(t>=30&&!done){done=true;await p.evaluate(()=>{const a=document.querySelector('a.cta[data-pre="Probefahrt E-Dreirad"]');a&&a.click();});}});
  await c.b.close();}
})();
