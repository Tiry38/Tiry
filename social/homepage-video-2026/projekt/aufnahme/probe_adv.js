const {open}=require('./cap');const S='/tmp/claude-0/-home-user/8cfc6800-04c3-58f0-b8a5-07e760722d49/scratchpad/';
(async()=>{const c=await open({w:1920,h:1080,dpr:0.6,url:'https://www.velo-center.de/#lager'});const p=c.p;const st=async n=>{for(let i=0;i<n;i++)await c.step(1000/60)};
await p.evaluate(()=>{const i=document.querySelector('#lgQ');i.value='F Adventure';i.dispatchEvent(new Event('input',{bubbles:true}))});await st(40);
console.log(await p.evaluate(()=>[...document.querySelectorAll('article.lgc')].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\n/g,' | ')).join(' ## ')));
await p.evaluate(()=>document.querySelector('article.lgc').click());await st(80);
console.log(await p.evaluate(()=>[...document.querySelectorAll('.lgm-info button, .lgm-info [role=button]')].filter(e=>e.offsetParent).map(e=>e.textContent.trim().slice(0,40)+'|'+e.className).join(' ## ')));
await p.screenshot({path:S+'adv1.jpg',quality:55,type:'jpeg'});
await c.b.close();})();
