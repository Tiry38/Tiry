const {open,rec,easeIO,hideNotice}=require('./cap');const fs=require('fs');
(async()=>{const c=await open({w:1080,h:1920,dpr:1,url:'https://www.velo-center.de/'});const p=c.p;
console.log('Hinweis ausgeblendet:',await hideNotice(p));
const K=[[0,540,1000],[0.4,540,1000],[2.8,140,1150],[5.8,940,820],[7.0,560,980]];
const at=s=>{for(let i=0;i<K.length-1;i++){const [t0,x0,y0]=K[i],[t1,x1,y1]=K[i+1];if(s<=t1){const e=easeIO((s-t0)/(t1-t0));return [x0+(x1-x0)*e,y0+(y1-y0)*e]}}return [K[K.length-1][1],K[K.length-1][2]]};
const log=[];
await p.mouse.move(540,1000);
await rec(c,'reagiert',11*30,async t=>{const s=t/30;const [x,y]=at(s);await p.mouse.move(x,y);
  if(s>7.2){await p.evaluate(y=>scrollTo(0,y),1500*easeIO((s-7.2)/3.6));}
  if(Number.isInteger(t))log.push([+x.toFixed(1),+y.toFixed(1)]);});
fs.writeFileSync('../public/clips/reagiert-maus.json',JSON.stringify(log));
await c.b.close();})();
