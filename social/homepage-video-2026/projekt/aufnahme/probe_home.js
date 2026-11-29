const {open}=require('./cap');
(async()=>{const c=await open({dpr:1,url:'https://www.velo-center.de/'});const p=c.p;
const r=await p.evaluate(()=>{const q=s=>[...document.querySelectorAll(s)];const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
 const g=q('*').filter(e=>vis(e)&&e.children.length<6&&/geschlossen/.test(e.textContent)&&/Dienstag/.test(e.textContent)).map(e=>[e.tagName,e.id,e.className,JSON.stringify(e.getBoundingClientRect())]).slice(-3);
 const hl=q('.hlive,#hLive').map(e=>[e.id,e.className,e.textContent.trim().slice(0,60),JSON.stringify(e.getBoundingClientRect())]);
 const vtx=typeof window.VTX, go=typeof window.go;
 const nav=q('a').filter(e=>/Kontakt|TERMIN|Termin/.test(e.textContent)&&vis(e)).map(e=>[e.textContent.trim(),e.getAttribute('href'),JSON.stringify(e.getBoundingClientRect())]).slice(0,6);
 return {g,hl,vtx,go,nav}});
console.log(JSON.stringify(r,null,1));await c.b.close();})();
