const {open}=require('./cap');const fs=require('fs');
const S='/tmp/claude-0/-home-user/8cfc6800-04c3-58f0-b8a5-07e760722d49/scratchpad/';
(async()=>{const c=await open({w:1920,h:1080,dpr:0.6,url:'https://www.velo-center.de/#lager'});const p=c.p;
const st=async n=>{for(let i=0;i<n;i++)await c.step(1000/60)};
const info=await p.evaluate(()=>{const sel=[...document.querySelectorAll('select')].map(s=>[...s.options].map(o=>o.value+':'+o.text));
 const inp=document.querySelector('input[placeholder*="Marke"]');const so=[...document.querySelectorAll('a,button')].filter(e=>/SONDERANGEBOTE|Sonderangebote/i.test(e.textContent)).map(e=>e.tagName+' '+(e.getAttribute('href')||'')+' '+e.className);
 return {sel,inp:inp&&inp.outerHTML.slice(0,150),so}});
console.log(JSON.stringify(info,null,1));
// Suche "Tour"
await p.click('input[placeholder*="Marke"]');await p.keyboard.type('Tour',{delay:30});await st(60);
await p.evaluate(()=>{const g=document.querySelector('article.lgc');g&&g.scrollIntoView({block:'center'})});await st(30);
await p.screenshot({path:S+'l_tour.jpg',quality:60,type:'jpeg'});
const cards=await p.evaluate(()=>[...document.querySelectorAll('article.lgc')].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\n/g,' | ').slice(0,120)));
console.log('Tour:',cards.length,JSON.stringify(cards.slice(0,12),null,0));
// Karte anklicken -> Detail
await p.evaluate(()=>{const a=[...document.querySelectorAll('article.lgc')].find(e=>e.offsetParent);a.click()});await st(90);
await p.screenshot({path:S+'l_detail.jpg',quality:60,type:'jpeg'});
console.log('Detail:',await p.evaluate(()=>{const d=document.querySelector('[class*=detail],[class*=lgd],dialog[open],.modal');return d?d.innerText.slice(0,500):location.hash}));
await c.b.close();})();
