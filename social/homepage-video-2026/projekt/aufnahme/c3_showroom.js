const {open,rec}=require('./cap');
(async()=>{const c=await open({dpr:2,url:'https://www.velo-center.de/'});
await rec(c,'showroom',26*30,null,{clip:{x:960,y:420,width:680,height:560}});
await c.b.close();})();
