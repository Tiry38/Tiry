const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['iPhone 15'],locale:'de-DE'});const p=await ctx.newPage();
await p.goto('https://www.velo-center.de/',{waitUntil:'load'});await p.waitForTimeout(4000);
const dump=()=>p.evaluate(()=>{const vis=e=>e.offsetParent||getComputedStyle(e).position==='fixed';
 const txt=document.body.innerText.replace(/\s+/g,' ').slice(0,900);
 const ctl=[...document.querySelectorAll('button,input,select,a[href^="#"]')].filter(vis).map(e=>{const r=e.getBoundingClientRect();return e.tagName+(e.id?'#'+e.id:'')+'['+[...e.attributes].filter(a=>a.name.startsWith('data-')).map(a=>a.name+'='+a.value.slice(0,12)).join(',')+']:'+(e.textContent||e.placeholder||'').trim().replace(/\s+/g,' ').slice(0,22)+'@'+Math.round(r.top+scrollY)}).slice(0,90).join(' | ');
 return txt+'\n--CTL: '+ctl});
console.log('#### HOME\n',await dump());
for(const h of ['lager','finder','isy']){await p.evaluate(h=>location.hash='#'+h,h);await p.waitForTimeout(2500);console.log('#### '+h+' scrollY',await p.evaluate(()=>scrollY),'\n',await dump());}
await b.close();})();
