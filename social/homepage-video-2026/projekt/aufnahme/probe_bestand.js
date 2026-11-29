const {open}=require('./cap');
(async()=>{const c=await open({w:1280,h:800,dpr:0.5,url:'https://www.velo-center.de/#lager'});const p=c.p;
for(let i=0;i<120;i++)await c.step(1000/60);
const all=await p.evaluate(()=>{const L=window.vcLager();
 const find=(o,dep)=>{if(!o||dep>4||typeof o!=='object')return null;if(Array.isArray(o.raeder))return o;for(const v of Object.values(o)){const r=find(v,dep+1);if(r)return r}return null};
 const B=find(L,0);if(!B)return {err:'kein raeder',keys:Object.keys(L)};
 return {stand:B.stand,quelle:B.quelle,rows:B.raeder.flatMap(r=>(r.farben||[]).map(f=>({m:r.marke,mo:r.modell,fa:f.farbe,j:f.jahr,s:f.status,p:f.preis,u:f.uvp||f.uvpAlt||null,res:!!f.res,b:f.bild,rh:r.rahmen,id:f.id,fk:Object.keys(f).join(',')})))}});
require('fs').writeFileSync('live-bestand.json',JSON.stringify(all));
await c.b.close();})();
