const {open,rec,easeIO}=require('./cap');
(async()=>{const c=await open({mobile:true,dpr:3,url:'https://www.velo-center.de/#treffen'});const p=c.p;
const y=await p.evaluate(()=>{const e=[...document.querySelectorAll('*')].find(e=>e.children.length===0&&e.textContent.trim()==='283');return e?e.getBoundingClientRect().top+scrollY:700});
console.log('283',y);await p.evaluate(()=>scrollTo(0,0));
await rec(c,'treffen-handy',8*30,async t=>{const s=t/30;if(s>1.8)await p.evaluate(v=>scrollTo(0,v),(y-120)*easeIO((s-1.8)/3.4));});
await c.b.close();})();
