import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir='test-results/agent07';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const reports={};
try{
 for(const [name,query] of [['domestic','scene=domestic'],['domestic-deform','scene=domestic&npcdeform=1'],['hands','scene=hands'],['crowd-off','scene=crowd&npcmid=0'],['crowd-on','scene=crowd&npcmid=1']]){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   await page.goto('http://127.0.0.1:4851/agent07-qa.html?'+query,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.__agent07qa,{},{timeout:90000});
   const report=await page.evaluate(()=>window.__agent07qa);
   reports[name]={...report,errors};
   await page.screenshot({path:dir+'/'+name+'.png'});
   assert.equal(errors.length,0,JSON.stringify(errors));
   assert.equal(report.glError,0);
   assert.ok(report.colors>20);
   assert.ok(report.calls>0&&report.triangles>0);
   if(name==='domestic'||name==='domestic-deform'){assert.ok(report.bowl&&report.wood&&report.tray);assert.equal(report.deformed,name==='domestic-deform'?3:0);}
   if(name==='hands'){assert.equal(report.hands,2);assert.ok(report.vertices.every(v=>v>300));}
   if(name==='crowd-off')assert.deepEqual([report.mid,report.far],[0,3]);
   if(name==='crowd-on')assert.deepEqual([report.mid,report.far],[1,2]);
   console.log(name,JSON.stringify(report));
  }finally{await page.close();}
 }
 assert.equal(reports['crowd-on'].calls,reports['crowd-off'].calls,'same visible render call count in isolated fixture');
}finally{await writeFile(dir+'/metrics.json',JSON.stringify(reports,null,2));await browser.close();}
