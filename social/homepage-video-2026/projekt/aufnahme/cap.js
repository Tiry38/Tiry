// Aufnahme-Werkzeug: nimmt die LIVE-Seite www.velo-center.de Bild für Bild auf (gesteuerte Seiten-Uhr).
// Die Seite wird NICHT verändert – nur im Aufnahme-Browser wird das Datum im Schild "Stand …" auf den Aufnahmetag gesetzt.
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const STAND=process.env.STAND||'29.11.2026';            // Aufnahmetag (Tiry-Entscheidung)
const CLOCK=new Date(process.env.CLOCK||'2026-11-28T11:00:00+01:00'); // Seiten-Uhr: Samstag Vormittag (Laden geöffnet)
const OUT=path.resolve(__dirname,'../public/clips');
const FR=path.resolve(__dirname,'frames');
const SEED=process.env.SEED||'';
const INIT=`(()=>{
  // Seite schaltet bei Software-Grafik (SwiftShader) auf stehendes Hintergrundbild. Für die Aufnahme melden wir eine normale Grafikkarte,
  // damit der Live-Hintergrund so läuft wie bei Kunden (Rechner ist nur langsamer; die Seiten-Uhr gleicht das aus).
  for(const P of [WebGLRenderingContext,window.WebGL2RenderingContext].filter(Boolean)){const g=P.prototype.getParameter;P.prototype.getParameter=function(x){if(x===0x9246)return 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)';if(x===0x9245)return 'Google Inc. (NVIDIA)';return g.call(this,x)}}
  window.__vmSW=1; // eingebauter Schalter der Seite: Laub-Verwandlung auch mit Software-Grafik (Aufnahme-Rechner ohne Grafikkarte)
  if('${SEED}'){let a=${SEED||0}>>>0;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const R=Math.random;try{crypto.getRandomValues=function(arr){for(let i=0;i<arr.length;i++)arr[i]=Math.floor(R()*4294967296)>>>0;return arr}}catch(e){}}
  // Datum im Schild "Stand TT.MM.JJJJ" -> Aufnahmetag
  const fix=n=>{if(n.nodeType===3){const t=n.nodeValue;let u=t.replace(/(Stand\\s*)\\d{1,2}\\.\\d{1,2}\\.\\d{4}/,'$1${STAND}');
     if(u===t&&/^\\s*(Stand\\s*)?\\d{2}\\.\\d{2}\\.\\d{4}\\s*$/.test(t)&&n.parentElement&&/Stand/.test((n.parentElement.parentElement||n.parentElement).textContent))u=t.replace(/\\d{2}\\.\\d{2}\\.\\d{4}/,'${STAND}');
     if(u!==t)n.nodeValue=u;}
   else n.childNodes&&n.childNodes.forEach(fix)};
  const mo=new MutationObserver(ms=>ms.forEach(m=>{if(m.type==='characterData')fix(m.target);else m.addedNodes.forEach(fix)}));
  document.addEventListener('DOMContentLoaded',()=>{fix(document.body);mo.observe(document.body,{subtree:true,childList:true,characterData:true})});
  // virtuelle Zeit für CSS-/WAAPI-Animationen (laufen sonst in Echtzeit)
  const T=new WeakMap();
  window.__vt=dt=>{for(const a of document.getAnimations()){let v=T.get(a);
     if(v===undefined){v=a.currentTime||0;}else v+=dt*(a.playbackRate||1);
     T.set(a,v);try{a.pause();const e=a.effect&&a.effect.getComputedTiming?a.effect.getComputedTiming():null;
       if(e&&isFinite(e.endTime)&&v>=e.endTime){a.finish();}else a.currentTime=v;}catch(_){}}};
})();`;
async function open({mobile=false,w=1920,h=1080,dpr=1,url,css=''}){
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars','--lang=de-DE'],env:{...process.env,LANG:'de_DE.UTF-8',LANGUAGE:'de'}});
  const ctx=await b.newContext({...(mobile?{...devices['iPhone 15'],deviceScaleFactor:dpr}:{viewport:{width:w,height:h},deviceScaleFactor:dpr}),locale:'de-DE',timezoneId:'Europe/Berlin'});
  const p=await ctx.newPage();
  await p.addInitScript(INIT);
  if(css)await p.addInitScript(c=>{document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=c;document.head.appendChild(st)})},css);
  await p.clock.install({time:CLOCK});
  await p.clock.pauseAt(new Date(CLOCK.getTime()+200)); // Uhr steht ab Beginn: nur runFor bewegt sie (sonst misst die Seite echte, langsame Bildzeiten)
  await p.goto(url,{waitUntil:'load',timeout:120000});
  await p.waitForLoadState('networkidle',{timeout:30000}).catch(()=>{});await p.waitForTimeout(3000);
  const step=async dt=>{await p.evaluate(d=>window.__vt&&window.__vt(d),dt);await p.clock.runFor(dt);};
  for(let i=0;i<240;i++)await step(1000/60); // 4 s Seitenzeit einschwingen mit 60 Hz
  return {b,p,step};
}
// Aufnahme: n Bilder mit 30 fps; je Bild 2 Schritte à 1/60 s (volle Shader-Qualität der Seite)
async function rec(ctx,name,n,act,{clip,fps=30,quality=93}={}){
  const {p,step}=ctx;const dir=path.join(FR,name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  const sub=60/fps;
  for(let i=0;i<n;i++){
    for(let s=0;s<sub;s++){ if(act) await act(i+s/sub); await step(1000/60);}
    await p.waitForTimeout(15);
    await p.screenshot({path:path.join(dir,String(i).padStart(5,'0')+'.jpg'),type:'jpeg',quality,clip});
    if(i%30===0)process.stdout.write(name+' '+i+'/'+n+'\n');
  }
  fs.mkdirSync(OUT,{recursive:true});
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(dir,'%05d.jpg'),'-c:v','libx264','-preset','slow','-crf','14','-pix_fmt','yuv420p','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2',path.join(OUT,name+'.mp4')]);
  console.log('fertig',name);
}
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeIO=t=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,t)));
// befristeten Hinweis (z. B. „Dienstag, 01.12. geschlossen“) nur in der Aufnahme ausblenden – Video soll länger gültig bleiben
async function hideNotice(p){return p.evaluate(()=>{const c=[...document.querySelectorAll('body *')].filter(e=>/Weiterbildung bei/.test(e.textContent)&&/Dienstag/.test(e.textContent)).filter(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top<1400&&r.height<500});const e=c[c.length-1];if(e){e.style.visibility='hidden';return e.className||e.tagName}return null})}
module.exports={hideNotice,open,rec,ease,easeIO,STAND};
