const {open}=require('./cap');const best=require('./live-bestand.json').rows;
(async()=>{const out=[];
for(const seed of (process.env.SEEDS||'1,2,3,4,5,6').split(',')){process.env.SEED=seed;
 delete require.cache[require.resolve('./cap')];const {open}=require('./cap');
 const c=await open({w:1280,h:720,dpr:0.4,url:'https://www.velo-center.de/'});const p=c.p;
 const seq=[];for(let k=0;k<5;k++){const n=await p.evaluate(()=>{const i=[...document.querySelectorAll('.hvis img, #hShow img, img')].filter(e=>e.offsetParent&&/img\/(show|bestand)\//.test(e.currentSrc||e.src)).map(e=>(e.currentSrc||e.src).split('/').pop());return i});seq.push(n.join('+'));for(let i=0;i<60;i++)await c.step(1000/60);}
 out.push([seed,seq]);console.log(seed,JSON.stringify(seq));await c.b.close();}
})();
