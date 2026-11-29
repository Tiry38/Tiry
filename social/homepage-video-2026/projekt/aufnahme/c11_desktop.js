// Desktop-Ansicht (1920×1080) – Hauptbilder (Tiry 29.11.2026: Desktop ist übersichtlicher)
const {open,rec,easeIO}=require('./cap');
const which=process.argv[2];
(async()=>{
 if(which==='lager'){
  const c=await open({dpr:1.5,url:'https://www.velo-center.de/#lager'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
  const y=await p.evaluate(()=>{const a=document.querySelector('article.lgc');return a.getBoundingClientRect().top+scrollY});
  console.log('erste Karte',y);
  const Y=y-330;
  await rec(c,'lager-desktop',9*30,async t=>{const s=t/30;await p.mouse.move(1500-200*easeIO(s/9),300+300*easeIO(s/9));
    if(s>2.2)await p.evaluate(v=>scrollTo(0,v),Y*easeIO((s-2.2)/3.4));});
  await c.b.close();
 } else if(which==='karte'){
  const c=await open({dpr:2,url:'https://www.velo-center.de/#lager'});const p=c.p;
  const h=await p.evaluateHandle(()=>[...document.querySelectorAll('article.lgc')].find(e=>e.textContent.replace(/\s+/g,'').includes('–800€i:SYE5ZRFCX47cm')));
  await h.asElement().scrollIntoViewIfNeeded();await c.step(300);
  await h.asElement().screenshot({path:'../public/clips/karte-800-desktop.png'});
  console.log(await p.evaluate(e=>e.innerText.replace(/\n/g,' | '),h));
  await c.b.close();
 } else if(which==='drei'){
  const c=await open({dpr:1,url:'https://www.velo-center.de/#dreirad'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
  const y=await p.evaluate(()=>{const e=[...document.querySelectorAll('h3,h4,strong,b')].find(e=>/^Standsicher/.test(e.textContent.trim()));return e?e.getBoundingClientRect().top+scrollY:900});
  console.log('Standsicher',y);
  await rec(c,'dreirad-desktop',7*30,async t=>{const s=t/30;await p.mouse.move(900+300*Math.sin(s*0.5),500);if(s>2.2)await p.evaluate(v=>scrollTo(0,v),(y-420)*easeIO((s-2.2)/3));});
  await c.b.close();
 } else if(which==='treffen'){
  const c=await open({dpr:1,url:'https://www.velo-center.de/#treffen'});const p=c.p;await p.evaluate(()=>scrollTo(0,0));
  const y=await p.evaluate(()=>{const e=[...document.querySelectorAll('*')].find(e=>e.children.length===0&&e.textContent.trim()==='283');return e?e.getBoundingClientRect().top+scrollY:700});
  console.log('283',y);
  await p.screenshot({path:'treffen-desktop-voll.jpg',fullPage:true,type:'jpeg',quality:70});
  await p.evaluate(()=>scrollTo(0,0));
  await rec(c,'treffen-desktop',7*30,async t=>{const s=t/30;await p.mouse.move(900+300*Math.sin(s*0.5),500);if(s>2)await p.evaluate(v=>scrollTo(0,v),Math.max(0,y-380)*easeIO((s-2)/3));});
  await c.b.close();
 }
})();
