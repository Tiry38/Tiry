// Showroom-Folge je Zufallszahl: welches Rad steht wann (Sekunden ab Aufnahmebeginn)
const best=require('./live-bestand.json').rows;
const info=f=>{const base=f.replace(/-(480|960)\.webp$/,'.webp');const r=best.find(x=>x.b&&x.b.endsWith('/'+base));return r?`${r.m} ${r.mo} | ${r.fa} | ${r.j} ${r.s}`:base};
(async()=>{for(const seed of (process.env.SEEDS||'1').split(',')){process.env.SEED=seed;delete require.cache[require.resolve('./cap')];const {open}=require('./cap');
 const c=await open({w:1366,h:920,dpr:0.4,url:'https://www.velo-center.de/'});const p=c.p;const seq=[];let last='';
 for(let k=0;k<130;k++){const n=await p.evaluate(()=>{const i=[...document.querySelectorAll('img')].filter(e=>e.offsetParent&&/img\/(show|bestand)\/.*-(480|960)\.webp/.test(e.currentSrc||e.src)).map(e=>(e.currentSrc||e.src).split('/').pop());return i[0]||''});
   if(n!==last){seq.push(`${(k*0.25).toFixed(2)}s ${info(n)}`);last=n;}for(let i=0;i<15;i++)await c.step(1000/60);}
 console.log('SEED',seed,'\n  '+seq.join('\n  '));await c.b.close();}})();
