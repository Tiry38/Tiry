const {open,rec}=require('./cap');
(async()=>{const c=await open({w:1080,h:1920,dpr:1,url:'https://www.velo-center.de/#dreirad'});const p=c.p;let done=false;
await rec(c,'explo',6*30,async t=>{if(t>=30&&!done){done=true;await p.evaluate(()=>{const a=document.querySelector('a.cta[data-pre="Probefahrt E-Dreirad"]');a&&a.click();});}});
const v=await p.evaluate(()=>[...document.querySelectorAll('textarea,input,select,[aria-pressed=true],.on,.sel')].filter(e=>e.offsetParent).map(e=>(e.value||e.textContent||'').trim().slice(0,60)).filter(Boolean).slice(0,12));
console.log('Formular:',JSON.stringify(v));
await p.screenshot({path:'explo-ende.jpg',quality:80,type:'jpeg'});
await c.b.close();})();
