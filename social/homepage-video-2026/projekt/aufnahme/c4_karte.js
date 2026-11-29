const {open}=require('./cap');
(async()=>{const c=await open({mobile:true,dpr:3,url:'https://www.velo-center.de/#lager'});const p=c.p;
await p.evaluate(()=>scrollTo(0,1000));await c.step(500);
const h=await p.evaluateHandle(()=>[...document.querySelectorAll('article.lgc')].find(e=>e.textContent.replace(/\s+/g,'').includes('–800€i:SYE5ZRFCX47cm')));
await h.asElement().screenshot({path:'../public/clips/karte-800.png'});
const t=await p.evaluate(e=>e.innerText,h);console.log(t);
await c.b.close();})();
