import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:956,height:440},hasTouch:true});
const errors=[],shaderErrors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|shader compilation|gfx (terrain|water) hook: baseline changed/i.test(m.text()))shaderErrors.push(m.text());});
const records=[],captures=[];
const report=()=>writeFileSync('qa-output/gfx-result.json',JSON.stringify({records,captures,errors,shaderErrors,physicalPhone:false,renderer:'SwiftShader'},null,2));
async function screenshotStable(name,revision){
 // Stop scheduling new animation frames after the actual lab has rendered.
 // Do not alter quality, renderer, camera, scene, pixels or measured frame samples.
 console.log('capture start',name,revision);
 await page.evaluate(()=>{
  const native=window.requestAnimationFrame.bind(window);
  const held=[];
  window.__qaHeldFrames=held;
  window.requestAnimationFrame=(cb)=>{held.push(cb);return -held.length;};
  window.__qaResume=()=>{window.requestAnimationFrame=native;for(const cb of held.splice(0))native(cb);delete window.__qaHeldFrames;delete window.__qaResume;};
 });
 try{
  await page.waitForFunction(()=>window.__qaHeldFrames?.length>0,undefined,{polling:100,timeout:60000});
  const observed=await page.evaluate(()=>window.__tfGfxLab?.revision);
  assert.equal(observed,revision,'revision changed during pause');
  const path='qa-output/'+name+'.png',started=Date.now();
  await page.screenshot({path,timeout:120000});
  const png=readFileSync(path);
  assert.equal(png.readUInt32BE(16),956,'screenshot width');
  assert.equal(png.readUInt32BE(20),440,'screenshot height');
  captures.push({name,revision,bytes:png.length,ms:Date.now()-started});
  report();console.log('capture complete',name,png.length);
 }finally{await page.evaluate(()=>window.__qaResume?.());}
}
async function capture(name,after,revision,night){
 await page.waitForFunction(a=>{const d=window.__tfGfxLab;return d?.after===a.after&&d.revision===a.revision&&d.night===a.night&&d.frames>=3;},{after,revision,night},{timeout:120000});
 const d=await page.evaluate(()=>({...window.__tfGfxLab,canvas:[document.querySelector('#game-canvas').width,document.querySelector('#game-canvas').height]}));
 assert.ok(d.calls>0&&d.triangles>0&&Number.isFinite(d.p95));
 assert.ok(d.forestReady&&d.forestInstances>0,'authored GLB forest required');
 assert.ok(d.lodReady&&d.lodEnabled,'matched actual tree LOD required');
 assert.ok(Number.isInteger(d.forestNear)&&d.forestNear>=0&&d.forestFar>=0&&d.forestNear+d.forestFar===d.forestInstances,'LOD census');
 assert.ok(d.inventory.forest>0&&d.inventory.terrain>0&&d.inventory.hero>0,'scene census required');
 records.push({name,...d});
 report();await screenshotStable(name,revision);
}
try{
 await page.goto('http://127.0.0.1:4851/?gfxlab=1',{waitUntil:'domcontentloaded',timeout:120000});
 await capture('camp-after',true,0,false);
 await page.getByRole('button',{name:'After',exact:true}).click();
 await capture('camp-before',false,1,false);
 assert.equal(records[0].spot,records[1].spot);
 assert.deepEqual(records[0].canvas,records[1].canvas);
 assert.equal(records[0].forestFar,records[1].forestFar);
 assert.equal(records[0].inventory.forest,records[1].inventory.forest);
 await page.getByRole('button',{name:'Before',exact:true}).click();
 await page.getByRole('button',{name:'Next view',exact:true}).click();
 await capture('second-view-after',true,3,false);
 await page.getByRole('button',{name:'Day/night',exact:true}).click();
 await capture('second-view-night',true,4,true);
 assert.equal(captures.length,4);
 assert.ok(records.some(r=>r.forestFar>0),'at least one actual far impostor required');
 assert.deepEqual(errors,[]);
 assert.deepEqual(shaderErrors,[]);
}finally{
 report();
 await browser.close();
}
