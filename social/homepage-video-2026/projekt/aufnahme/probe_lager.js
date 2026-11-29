const {open}=require('./cap');
(async()=>{const c=await open({mobile:true,dpr:1,url:'https://www.velo-center.de/#lager'});const p=c.p;
const r=await p.evaluate(()=>{const q=s=>[...document.querySelectorAll(s)];
 const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
 const out={};const st=q('*').filter(e=>e.children.length<3&&/Stand\s*\d/.test(e.textContent)&&vis(e)).map(e=>[e.tagName,e.className,e.textContent.trim().slice(0,60),e.getBoundingClientRect().top+scrollY]);out.st=st.slice(0,4);
 const cards=q('[class*=card],[class*=kart],article').filter(vis).filter(e=>/UVP/.test(e.textContent)).slice(0,12).map(e=>[e.tagName,e.className.slice(0,40),e.textContent.replace(/\s+/g,' ').trim().slice(0,90),Math.round(e.getBoundingClientRect().top+scrollY),Math.round(e.getBoundingClientRect().left)]);out.cards=cards;
 out.h=document.documentElement.scrollHeight;return out});
console.log(JSON.stringify(r,null,1));await p.screenshot({path:'probe_lager.jpg'});await c.b.close();})();
