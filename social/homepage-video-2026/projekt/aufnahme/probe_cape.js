const {open}=require('./cap');const S='/tmp/claude-0/-home-user/8cfc6800-04c3-58f0-b8a5-07e760722d49/scratchpad/';
(async()=>{const c=await open({w:1920,h:1080,dpr:0.6,url:'https://www.velo-center.de/#lager'});const p=c.p;const st=async n=>{for(let i=0;i<n;i++)await c.step(1000/60)};
for(const q of ['Cape','Aera','2027','RT PX','20 Jahre']){
 await p.evaluate(()=>{const i=document.querySelector('#lgQ');i.focus();i.select()});await p.keyboard.insertText(q);await st(40);
 const r=await p.evaluate(()=>[...document.querySelectorAll('article.lgc')].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\n/g,' | ').slice(0,110)));
 console.log('##',q,r.length,JSON.stringify(r.slice(0,8)));
 if(q==='Cape'||q==='Aera'){await p.evaluate(()=>scrollTo(0,560));await st(20);await p.screenshot({path:S+'q_'+q+'.jpg',quality:50,type:'jpeg'});await p.evaluate(()=>scrollTo(0,0));}
}
await c.b.close();})();
