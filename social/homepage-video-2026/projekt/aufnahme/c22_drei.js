const {open,rec,easeIO}=require('./cap');
(async()=>{const c=await open({dpr:1.5,url:'https://www.velo-center.de/#dreirad'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
const y=await p.evaluate(()=>{const e=[...document.querySelectorAll('h2,h3')].find(e=>/Welcher Easy Rider/.test(e.textContent));return e?e.getBoundingClientRect().top+scrollY:1800});
const y2=await p.evaluate(()=>{const e=[...document.querySelectorAll('h3,h4,strong,b')].find(e=>/^Standsicher/.test(e.textContent.trim()));return e?e.getBoundingClientRect().top+scrollY:900});
console.log('Vergleich',y,'Standsicher',y2);
await rec(c,'v2-drei',12*30,async t=>{const s=t/30;await p.mouse.move(1000+250*Math.sin(s*0.4),560);
  let v=0;if(s>2.5&&s<5)v=(y2-420)*easeIO((s-2.5)/2.5);else if(s>=5&&s<7)v=y2-420;else if(s>=7)v=(y2-420)+((y-120)-(y2-420))*easeIO((s-7)/3);
  await p.evaluate(v=>scrollTo(0,v),v);});
await c.b.close();})();
