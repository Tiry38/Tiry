const {open}=require('./cap');
(async()=>{const t0=Date.now();const c=await open({mobile:true,dpr:2.75,url:'https://www.velo-center.de/'});const p=c.p;
console.log('open',Date.now()-t0);
let t=Date.now();for(let i=0;i<10;i++)await c.step(1000/60);console.log('10 steps',Date.now()-t);
t=Date.now();await p.screenshot({path:'../../probe/m0.jpg',type:'jpeg',quality:85});console.log('shot',Date.now()-t);
const H=await p.evaluate(()=>document.documentElement.scrollHeight);console.log('H',H);
const ids=await p.evaluate(()=>[...document.querySelectorAll('section[id],div[id].sec,main [id]')].filter(e=>e.offsetHeight>200).map(e=>e.id+':'+Math.round(e.getBoundingClientRect().top+scrollY)+':'+e.offsetHeight));console.log(ids.join(' | '));
const links=await p.evaluate(()=>[...document.querySelectorAll('a,button')].filter(e=>e.offsetParent).slice(0,60).map(e=>e.textContent.trim().slice(0,30)+'→'+(e.getAttribute('href')||'')).join(' | '));console.log(links);
for(let i=1;i<=8;i++){await p.evaluate(y=>scrollTo(0,y),i*800);for(let k=0;k<30;k++)await c.step(1000/60);await p.screenshot({path:`../../probe/m${i}.jpg`,type:'jpeg',quality:70});}
await c.b.close();})();
