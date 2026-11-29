// Fassung 4: Startseite im Tablet-Format (1366×920), Showroom mit Laub-Verwandlung.
// Nur im Aufnahme-Browser: Der Showroom wählt nur aus Bestandsfotos, die aktuell (2026/27), farbig und nicht Gudereit sind (Tiry 29.11.2026).
const {open,rec,hideNotice}=require('./cap');const fs=require('fs');
const OK=fs.readFileSync('showroom-auswahl.txt','utf8').split(',').filter(Boolean);
(async()=>{
const c=await open({w:1366,h:920,dpr:1.5,url:'about:blank'});const p=c.p;
await p.addInitScript(ok=>{const set=new Set(ok);const f0=Array.prototype.filter;
  const base=s=>String(s||'').split('/').pop().replace(/-(400|480|640|960)\.webp$/,'.webp');
  Array.prototype.filter=function(...a){const r=f0.apply(this,a);
    if(r.length>3&&r[0]&&typeof r[0]==='object'&&typeof r[0].img==='string'&&/img\/(show|bestand)\//.test(r[0].img)){const q=f0.call(r,x=>set.has(base(x.img)));if(q.length)return q;}
    return r;};},OK);
await p.goto('https://www.velo-center.de/',{waitUntil:'load'});await p.waitForTimeout(4000);
for(let i=0;i<240;i++)await c.step(1000/60);
console.log('Hinweis:',await hideNotice(p));
const seen=[];let last='';
await rec(c,'v4-home',16*30,async t=>{const s=t/30;await p.mouse.move(400+120*Math.sin(s*0.4),560);
  if(Number.isInteger(t)&&t%10===0){const n=await p.evaluate(()=>{const i=[...document.querySelectorAll('img')].filter(e=>e.offsetParent&&/img\/(show|bestand)\/.*-(480|960)\.webp/.test(e.currentSrc||e.src)).map(e=>(e.currentSrc||e.src).split('/').pop());return i[0]||''});if(n!==last){seen.push((t/30).toFixed(2)+'s '+n);last=n;}await hideNotice(p);}});
console.log(seen.join('\n'));
await c.b.close();})();
