const {open}=require('./cap');
(async()=>{const c=await open({dpr:2,url:'https://www.velo-center.de/#lager'});const p=c.p;
await p.evaluate(()=>document.querySelector('#lgQ').focus());await p.keyboard.insertText('Aera 872');for(let i=0;i<60;i++)await c.step(1000/60);
const h=await p.evaluateHandle(()=>document.querySelector('article.lgc'));await h.asElement().scrollIntoViewIfNeeded();for(let i=0;i<30;i++)await c.step(1000/60);
await p.mouse.move(10,10);for(let i=0;i<40;i++)await c.step(1000/60);
await h.asElement().screenshot({path:'../public/clips/karte-aera.png'});
console.log(await p.evaluate(e=>e.innerText.replace(/\n/g,' | '),h));await c.b.close();})();
