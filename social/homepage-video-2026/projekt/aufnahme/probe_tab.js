const {open,hideNotice}=require('./cap');const S='/tmp/claude-0/-home-user/8cfc6800-04c3-58f0-b8a5-07e760722d49/scratchpad/';
(async()=>{for(const [w,h] of [[1024,1366],[1366,1024]]){const c=await open({w,h,dpr:0.5,url:'https://www.velo-center.de/'});await hideNotice(c.p);for(let i=0;i<30;i++)await c.step(1000/60);
await c.p.screenshot({path:S+`tab_${w}.jpg`,quality:55,type:'jpeg'});await c.b.close();}})();
