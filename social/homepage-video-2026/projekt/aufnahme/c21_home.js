const {open,rec,easeIO,hideNotice}=require('./cap');
(async()=>{const c=await open({dpr:1.5,url:'https://www.velo-center.de/'});const p=c.p;
console.log('Hinweis ausgeblendet:',await hideNotice(p));
await rec(c,'v2-home',9*30,async t=>{const s=t/30;await p.mouse.move(900+260*Math.sin(s*0.5),620+80*Math.sin(s*0.33));if(Number.isInteger(t)&&t%30===0)await hideNotice(p);});
const sr=await p.evaluate(()=>{const i=[...document.querySelectorAll('img')].filter(e=>e.offsetParent&&/img\/(show|bestand)\//.test(e.currentSrc||e.src)).map(e=>(e.currentSrc||e.src).split('/').slice(-1)[0]);return i});console.log('Showroom-Bilder',JSON.stringify(sr));
await c.b.close();})();
