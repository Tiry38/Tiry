// TikTok-Aufnahmen (Handy, iPhone 15, 1080×2343): node tt_take.js <szene>   DRY=1 = schneller Probelauf
const {open,rec,easeIO,hideNotice}=require('./cap');const fs=require('fs');
const DRY=!!process.env.DRY;const FPS=DRY?3:30;const DPR=DRY?1:2.75;
const SZ=process.argv[2];
const S={
 home:{url:'#start',dur:12,plan:async k=>{
   const y1=await k.top('#qaLg',-300);
   k.scroll(2.8,4.6,0,y1);
   k.tapAt(5.2,'#qaLg',0.5,0.5,false);           // Kreis ohne Klick
   const y2=await k.top('#qkSeason',-330);
   k.scroll(6.8,8.8,y1,y2);
   k.tapAt(9.6,'#qkSeason',0.5,0.5,false);}},
 lager:{url:'#lager',dur:20,plan:async k=>{
   const y1=await k.top('#lgQ',-170);
   k.scroll(0.5,2.3,0,y1);
   k.tapAt(3.0,'[data-rf="Tiefeinsteiger"]');
   k.tapAt(4.6,'#lgNur');
   k.later(5.4,async()=>{const y2=await k.top('article.lgc',-120);k.scroll(5.6,7.6,y1,y2);
     k.tapAt(9.0,'article.lgc',0.5,0.4);
     k.inner(10.4,12.4,'.lgm-p',0,0.42);
     k.inner(13.4,15.6,'.lgm-p',0.42,0.86);
     k.tapAt(16.6,()=>[...document.querySelectorAll('.lgm-p button,.lgm-p a')].find(e=>e.offsetParent&&(r=>r.top>90&&r.bottom<innerHeight-90)(e.getBoundingClientRect())&&/Probefahrt per WhatsApp/i.test(e.textContent))||null,0.5,0.5,false);
   });}},
 finder:{url:'#marken',dur:10,plan:async k=>{
   const y1=await k.top('[data-k="alltag"]',-330);
   k.scroll(0.3,1.6,0,y1);
   const pick=()=>{const b=[...document.querySelectorAll('[data-k]')].filter(e=>{const r=e.getBoundingClientRect();return e.offsetParent&&r.height>30&&r.top>60&&r.bottom<innerHeight-60});return b[0]||null};
   [2.3,3.7,5.1,6.5,7.9].forEach(t=>k.tapAt(t,pick));
   k.later(8.6,async()=>{});}},
 isy:{url:'#isy',dur:6,plan:async k=>{
   const y1=await k.top('.tflot',-260);
   k.scroll(0.3,2.6,0,y1);
   k.scroll(3.0,5.6,y1,y1+520);}},
 drei:{url:'#dreirad',dur:6,plan:async k=>{
   k.scroll(1.2,5.6,0,900);}},
};
(async()=>{const sc=S[SZ];const c=await open({mobile:true,dpr:DPR,url:'https://www.velo-center.de/'+sc.url});const p=c.p;
 await p.evaluate(()=>scrollTo(0,0));await hideNotice(p).catch(()=>{});
 for(let i=0;i<60;i++)await c.step(1000/60);
 const sc_=[],taps=[],lat=[],inn=[];const ev=[];
 const k={
  top:(sel,off)=>p.evaluate(([s,o])=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();return Math.max(0,Math.round(r.top+scrollY+o))},[sel,off]),
  scroll:(t0,t1,a,b)=>sc_.push([t0,t1,a,b]),
  tapAt:(t,sel,fx=.5,fy=.5,click=true)=>taps.push({t,sel,fx,fy,click}),
  later:(t,fn)=>lat.push({t,fn}),
  inner:(t0,t1,sel,a,b)=>inn.push([t0,t1,sel,a,b]),
 };
 await sc.plan(k);
 const n=Math.round(sc.dur*FPS);
 await rec(c,'tt-'+SZ+(DRY?'-dry':''),n,async t=>{const s=t/FPS;
  for(const L of lat)if(!L.done&&s>=L.t){L.done=1;await L.fn();}
  for(const [t0,t1,a,b] of sc_)if(s>=t0&&s<=t1+0.05)await p.evaluate(y=>scrollTo(0,y),Math.round(a+(b-a)*easeIO((s-t0)/(t1-t0))));
  for(const [t0,t1,sel,a,b] of inn)if(s>=t0&&s<=t1+0.05)await p.evaluate(([q,v])=>{const e=document.querySelector(q);if(e)e.scrollTop=(e.scrollHeight-e.clientHeight)*v},[sel,a+(b-a)*easeIO((s-t0)/(t1-t0))]);
  for(const T of taps)if(!T.done&&s>=T.t){T.done=1;
    const r=await p.evaluate(([fn,q,fx,fy])=>{const e=!fn?document.querySelector(q):(0,eval)('('+q+')')();if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width*fx,b.y+b.height*fy]},[typeof T.sel!=='string',typeof T.sel==='string'?T.sel:T.sel.toString(),T.fx,T.fy]);
    if(r){ev.push({t:+s.toFixed(2),x:+r[0].toFixed(1),y:+r[1].toFixed(1),klick:T.click});if(T.click)await p.mouse.click(r[0],r[1]);}
    else console.log('NICHT GEFUNDEN',s);}
 },{fps:FPS,quality:DRY?70:93});
 fs.writeFileSync('../public/clips/tt-'+SZ+(DRY?'-dry':'')+'-tipp.json',JSON.stringify({dpr:DPR,ev}));
 console.log('Tipps',JSON.stringify(ev));await c.b.close();})();
