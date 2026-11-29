const {open}=require('./cap');
(async()=>{const c=await open({w:540,h:960,dpr:1,url:'https://www.velo-center.de/'});const p=c.p;
for(let k=0;k<60;k++)await c.step(1000/60);
console.log(await p.evaluate(()=>{const g=document.getElementById('hg');const cs=getComputedStyle(g);let par=[];let e=g.parentElement;while(e&&e!==document.body){par.push(e.tagName+'#'+e.id+'.'+e.className);e=e.parentElement}return [cs.opacity,cs.visibility,cs.position,g.width,g.height,par.join(' < '),document.getElementById('hgGl')&&document.getElementById('hgGl').outerHTML.slice(0,200)]}));
await c.b.close();})();
