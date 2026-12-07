const { chromium } = require('playwright'); const fs=require('fs'), path=require('path');
(async()=>{ const b=await chromium.launch(); const dir=process.argv[2];
 for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.svg'))){
  const m=fs.readFileSync(path.join(dir,f),'utf8').match(/width="([\d.]+)mm" height="([\d.]+)mm"/);
  const w=+m[1], h=+m[2]; const px=w/25.4*96, py=h/25.4*96; const scale= f.startsWith('battery')?6:3;
  const p=await b.newPage({viewport:{width:Math.ceil(px),height:Math.ceil(py)},deviceScaleFactor:scale});
  await p.goto('file://'+path.resolve(dir,f)); await p.waitForTimeout(300);
  await p.screenshot({path:path.join(dir,f.replace('.svg','.png'))});
  await p.pdf({path:path.join(dir,f.replace('.svg','.pdf')),width:w+'mm',height:h+'mm',printBackground:true,pageRanges:'1'});
  await p.close(); }
 await b.close();})();
