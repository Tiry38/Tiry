const {open,rec}=require('./cap');
(async()=>{const c=await open({dpr:0.5,url:'https://www.velo-center.de/#dreirad'});const p=c.p;let done=false;
await rec(c,'test-explo',75,async t=>{if(t>=10&&!done){done=true;await p.evaluate(()=>{const a=[...document.querySelectorAll('a[href="#termin"]')][0];a.click();});}},{quality:70});
await c.b.close();})();
