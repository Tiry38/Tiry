const {open,rec,easeIO}=require('./cap');
(async()=>{const c=await open({mobile:true,dpr:3,url:'https://www.velo-center.de/#dreirad'});const p=c.p;
const y=await p.evaluate(()=>{const e=[...document.querySelectorAll('h3,h4,strong,b')].find(e=>/^Standsicher/.test(e.textContent.trim()));return e?e.getBoundingClientRect().top+scrollY:900});
console.log('Standsicher',y);await p.evaluate(()=>scrollTo(0,0));
await rec(c,'dreirad-handy',8*30,async t=>{const s=t/30;if(s>2)await p.evaluate(v=>scrollTo(0,v),(y-330)*easeIO((s-2)/3));});
await c.b.close();})();
