const {open}=require('./cap');
const css='';
(async()=>{const c=await open({w:1080,h:1920,dpr:1,url:'https://www.velo-center.de/',css});const p=c.p;
const hideAll=p=>p.evaluate(()=>{const g=document.getElementById('hg');
 for(const e of document.querySelectorAll('body *')){if(g&&(e===g||g.contains(e)))continue;if(g&&e.contains(g)){e.style.setProperty('visibility','hidden','important');continue;}e.style.setProperty('opacity','0','important');e.style.setProperty('visibility','hidden','important');}
 if(g){g.style.setProperty('visibility','visible','important');for(const c of g.querySelectorAll('*'))c.style.setProperty('visibility','visible','important');}});
if(process.env.HIDE)await hideAll(p);
console.log(await p.evaluate(()=>{const g=document.getElementById('hg');return g&&[getComputedStyle(g).opacity,getComputedStyle(g).visibility,g.width]}));
for(let i=0;i<6;i++){for(let k=0;k<10;k++)await c.step(1000/60);await p.mouse.move(100+i*70,500);await p.screenshot({path:`/tmp/claude-0/-home-user-Tiry/8cfc6800-04c3-58f0-b8a5-07e760722d49/scratchpad/st/p${i}.png`});}
await c.b.close();})();
