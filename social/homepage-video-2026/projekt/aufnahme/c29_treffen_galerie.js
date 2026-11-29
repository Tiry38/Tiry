// Fassung 4: Flug durch den Reiter i:SY-Treffen (Desktop), klein und in Bewegung – Bilder werden einzeln auf Gesichter geprüft
const {open,rec,easeIO}=require('./cap');const F=30;
(async()=>{const c=await open({dpr:1,url:'https://www.velo-center.de/#treffen'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
const y=await p.evaluate(()=>{const e=[...document.querySelectorAll('h2,h3')].find(e=>/Fünf Treffen/.test(e.textContent));return e?e.getBoundingClientRect().top+scrollY:3000});
const H=await p.evaluate(()=>document.documentElement.scrollHeight);
console.log('Galerie',y,'Seite',H);
const y1=Math.round(y-140), y2=Math.round(Math.min(H-1200,y+3200));
await rec(c,'v4-treffen',7.5*F,async t=>{const s=t/F;await p.mouse.move(1500,700);
  let v=0;if(s<2.2)v=y1*easeIO(s/2.2);else if(s<3.0)v=y1;else v=y1+(y2-y1)*easeIO((s-3.0)/4.5);
  await p.evaluate(v=>scrollTo(0,v),Math.round(v));});
await c.b.close();})();
