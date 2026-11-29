const {open}=require('./cap');
(async()=>{const c=await open({dpr:0.5,url:'https://www.velo-center.de/'});const p=c.p;
const sw=async(n)=>{for(let i=0;i<n;i++)await c.step(1000/60)};
for(let i=0;i<40;i++){await sw(15);await p.screenshot({path:`/tmp/claude-0/-home-user-Tiry/8cfc6800-04c3-58f0-b8a5-07e760722d49/scratchpad/st/a${String(i).padStart(2,'0')}.jpg`,clip:{x:1000,y:430,width:600,height:520},quality:50});}
console.log(await p.evaluate(()=>window.VM&&[VM.on,VM.ok]));
await c.b.close();})();
