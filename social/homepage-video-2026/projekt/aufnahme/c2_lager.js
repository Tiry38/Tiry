const {open,rec,easeIO}=require('./cap');
(async()=>{const c=await open({mobile:true,dpr:3,url:'https://www.velo-center.de/#lager'});const p=c.p;
await p.evaluate(()=>scrollTo(0,0));
const Y1=1130, F=30;
const card=await p.evaluate(()=>{const a=[...document.querySelectorAll('article.lgc')].find(e=>e.textContent.replace(/\s+/g,'').includes('–800€i:SYE5ZRFCX47cm'));const r=a.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+scrollY+r.height*0.35,w:r.width,h:r.height,top:r.top+scrollY,left:r.left}});
console.log(JSON.stringify(card));
let tapped=false;
await rec(c,'lager-handy',13*F,async t=>{const s=t/F;
  if(s<2) {} else if(s<5.5){await p.evaluate(y=>scrollTo(0,y),Y1*easeIO((s-2)/3.5));}
  else if(s>=8.2&&!tapped){tapped=true;await p.mouse.click(card.x,card.y-Y1);}
});
await c.b.close();})();
