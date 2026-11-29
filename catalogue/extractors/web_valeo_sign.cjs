// Usage: node web_valeo_sign.js <cld.bz short id> <page>  -> prints one signed page-vectorlayers URL (from the public flipbook viewer).
const {chromium}=require('/opt/node22/lib/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const pg=await b.newPage({viewport:{width:1000,height:1400}});
 let u=null;pg.on('response',r=>{const x=r.url(); if(/page-vectorlayers/.test(x)&&!u) u=x});
 await pg.goto('https://cld.bz/'+process.argv[2]+'/'+(process.argv[3]||'2'),{waitUntil:'load',timeout:60000});
 for(let i=0;i<20&&!u;i++) await pg.waitForTimeout(1000);
 console.log(u||'NONE'); await b.close();
})();
