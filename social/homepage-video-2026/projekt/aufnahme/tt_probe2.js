const {open}=require('./cap');
(async()=>{const c=await open({mobile:true,dpr:1,url:'https://www.velo-center.de/'});const p=c.p;
const S=async n=>{for(let k=0;k<n;k++)await c.step(1000/60)};
await p.screenshot({path:'../../probe/h0.jpg',quality:70,type:'jpeg'});
for(const h of ['lager','finder','isy','termin','dreirad','treffen']){
 await p.evaluate(h=>{location.hash='#'+h},h);await S(150);
 for(const [i,y] of [[0,0],[1,700],[2,1500]]){await p.evaluate(y=>scrollTo(0,y),y);await S(40);await p.screenshot({path:`../../probe/${h}${i}.jpg`,quality:70,type:'jpeg'});}
 console.log(h,await p.evaluate(()=>document.documentElement.scrollHeight));
}
await c.b.close();})();
