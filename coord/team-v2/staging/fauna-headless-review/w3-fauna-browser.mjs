import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const base=process.env.TF_APP??'http://127.0.0.1:4886/';
const source=process.env.TF_FAUNA_DATA??'../tf-wave2';
const b=await chromium.launch({headless:true,executablePath:process.env.TF_TEST_CHROMIUM??'/tmp/chromium',args:['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist']});
const modes=['stock','near','mid'];
try{
 for(const mode of modes){
   const p=await b.newPage({viewport:{width:956,height:440}});const errors=[];const requests=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().endsWith('/assets/fauna/Deer.glb'))requests.push(r.status());});
   if(mode!=='stock') {
     const bytes=await readFile(source+'/deer-native/fauna02-deer-'+mode+'.gltf');
     await p.route('**/assets/fauna/Deer.glb',r=>r.fulfill({status:200,contentType:'model/gltf+json',body:bytes}));
   }
   await p.goto(base+'qa-fauna-pass3.html');await p.waitForFunction(()=>!!window.qa);
   await p.evaluate(()=>window.qa.step(1));
   if(mode==='stock')await p.waitForTimeout(1000);
   else await p.waitForFunction(()=>window.qa.loaded(),{timeout:12000});
   const idle=await p.evaluate(()=>{window.qa.step(48);return window.qa.observe()});
   assert.deepEqual([idle.simMap,idle.simWorld],['moontrail',2]);
   assert.deepEqual(requests,[200]);assert.equal(idle.skinCount,mode==='stock'?0:1);
   if(mode!=='stock'){
     assert.equal(idle.active.length,21);
     assert.ok(idle.bounds.headForward>.2,JSON.stringify(idle.bounds));
     assert.ok(idle.bounds.meshTriangles<=1120);
   }
   const walk0=await p.evaluate(()=>{window.qa.step(20,2,1.2);return window.qa.observe()});
   const walk1=await p.evaluate(()=>{window.qa.step(9,2,1.2);return window.qa.observe()});
   const travel=walk1.root[2]-walk0.root[2];assert.ok(travel>.5&&travel<.6);
   const motion=mode==='stock'?0:walk0.active.filter((a,i)=>a.slice(1).some((x,j)=>Math.abs(x-walk1.active[i][j+1])>1e-5)).length;
   if(mode!=='stock')assert.ok(motion>=10);
   let floor=[walk0.bounds?.floorGap,walk1.bounds?.floorGap,idle.bounds?.floorGap].filter(Number.isFinite);
   const sweep=await p.evaluate(()=>{
     const v=[];
     for(const [speed,count] of [[0,18],[1.2,40],[3.1,40]]) for(let i=0;i<count;i++){
       window.qa.step(1,2,speed);const s=window.qa.observe();if(s.bounds)v.push(s.bounds.floorGap);
     }
     const calls=window.qa.picture().calls;return {v,calls};
   });
   floor=floor.concat(sweep.v);
   if(process.env.TF_SHOTS)await p.screenshot({path:process.env.TF_SHOTS+'/deer-'+mode+'.png'});
   const gates=await p.evaluate(()=>{
     window.qa.step(1,17.9); const near=window.qa.count();
     window.qa.step(1,18.1); const far=window.qa.count();
     window.qa.step(3,17.9); const back=window.qa.count();
     window.qa.step(1,2,0,1); const pressure=window.qa.count();
     window.qa.step(1,1,0,0,2); const two=window.qa.count();
     window.qa.step(1,95,0,0,1); const culled=window.qa.count();
     return {near,far,back,pressure,two,culled};
   });
   assert.deepEqual(gates.near,mode==='stock'?[0]:[1]);
   assert.deepEqual(gates.far,[0]);assert.deepEqual(gates.back,mode==='stock'?[0]:[1]);
   assert.deepEqual(gates.pressure,[0]);
   assert.deepEqual(gates.two,mode==='stock'?[0,0]:[1,0]);
   assert.deepEqual(gates.culled,[]);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({mode,requests,alive:idle.ids,stockRejectFallback:mode==='stock',idle:idle.bounds,changedBones:motion,calls:sweep.calls,gates,floorSamples:floor.length,floorMin:floor.length?Math.min(...floor):null,floorMax:floor.length?Math.max(...floor):null}));
   await p.close();
 }
 for(const [tier,pixels] of [['near',1024],['mid',512]]){
   const p=await b.newPage({viewport:{width:956,height:440}});
   const bytes=await readFile(source+'/rabbit-native/rabbit-'+tier+'-agouti.gltf');
   await p.route('**/qa-rabbit.gltf',r=>r.fulfill({status:200,body:bytes,contentType:'model/gltf+json'}));
   await p.goto(base+'qa-fauna-pass3.html');await p.waitForFunction(()=>!!window.qa);
   const v=await p.evaluate(()=>window.qa.rabbit('qa-rabbit.gltf','hop_to_bound'));
   assert.equal(v.bones,23);assert.ok(v.changed>=10);assert.ok(v.triangles<=1100);
   assert.deepEqual(v.material.map(x=>x.sizes),Array.from({length:3},()=>[pixels,pixels]));
   if(process.env.TF_SHOTS)await p.screenshot({path:process.env.TF_SHOTS+'/rabbit-'+tier+'.png'});
   console.log(JSON.stringify({species:'rabbit',tier,scope:'GLTFLoader and AnimationMixer only, not registered in FaunaView',...v}));
   await p.close();
 }
}finally{await b.close()}
