import {test,expect,chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {APP,SWIFT} from './helpers/touch';
for(const enabled of [false,true])test('Agent01 isolated actual hero resource release '+enabled,async()=>{
 test.setTimeout(240000);
 const browser=await chromium.launch({headless:true,args:SWIFT});const page=await browser.newPage({viewport:{width:640,height:440}});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const dir='test-results/hero-resource-proof';mkdirSync(dir,{recursive:true});const samples:unknown[]=[];
 const flags=enabled?'?herohead=authored&herohair=regional&heroneck=bridge&heroneckroot=fit&heronecktaper=1&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herouppermotion=1&herolower=tailored&herowaist=fitted':'?heroart=0';
 try{
  await page.goto(APP+'review-fixtures/hero-resource-proof.html'+flags);
  await page.waitForFunction(()=>!!(window as any).__resourceProof,null,{timeout:60000});
  for(let i=0;i<5;i++){
   await page.evaluate(()=>(window as any).__resourceProof.begin());
   await expect.poll(async()=>page.evaluate(()=> (window as any).__resourceProof.step().active),{timeout:30000}).toEqual(Array(9).fill(enabled?1:0));
   if(enabled)await expect.poll(async()=>page.evaluate(()=> (window as any).__resourceProof.step().atlas),{timeout:30000}).toBe('ready');
   await page.evaluate(()=>{for(let j=0;j<3;j++)(window as any).__resourceProof.step();});
   if(i===0)await page.screenshot({path:dir+'/'+enabled+'-mounted.png',scale:'css'});
   const s=await page.evaluate(()=> (window as any).__resourceProof.inspect());samples.push(s);
   expect(s.activeAfter).toEqual(Array(9).fill(0));expect(Object.values(s.stats)).toEqual(['','','','','']);
  }
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/'+enabled+'-receipt.json',JSON.stringify({enabled,samples,errors,limits:'Actual rig/adapter create and release in detached renderer, no world/creator or native device. Dispose events and renderer counters diagnostic; known shared textures may legitimately persist. No claim of leak-free release based on active counts alone.'},null,2));await browser.close();}
});

test('Agent01 same-rig tier and equipment resource isolation',async()=>{
 test.setTimeout(240000);
 const browser=await chromium.launch({headless:true,args:SWIFT});const page=await browser.newPage({viewport:{width:640,height:440}});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const dir='test-results/hero-resource-proof';mkdirSync(dir,{recursive:true});const samples:unknown[]=[];
 const all=Array(9).fill(1),none=Array(9).fill(0);
 const state=()=>page.evaluate(()=>(window as any).__resourceProof.snapshot());
 const wait=async(want:number[])=>expect.poll(async()=>page.evaluate(()=>(window as any).__resourceProof.step().active),{timeout:30000}).toEqual(want);
 const snap=async(label:string)=>{const s=await state();samples.push({label,...s});return s;};
 try{
  await page.goto(APP+'review-fixtures/hero-resource-proof.html?herohead=authored&herohair=regional&heroneck=bridge&heroneckroot=fit&heronecktaper=1&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herouppermotion=1&herolower=tailored&herowaist=fitted');
  await page.waitForFunction(()=>!!(window as any).__resourceProof,null,{timeout:60000});
  await page.evaluate(()=>(window as any).__resourceProof.begin());await wait(all);
  const first=await snap('initial-high');
  // Actual syncHeroArt tier mismatch releases and reattaches without rebuilding the base rig.
  for(let i=1;i<=5;i++){
   await page.evaluate(()=>(window as any).__resourceProof.tier(true));await wait(none);await snap('low-'+i);
   await page.evaluate(()=>(window as any).__resourceProof.tier(false));await wait(all);
   const s=await snap('high-'+i);expect(s.meshes).toBe(first.meshes);
  }
  // Exercise the real equipment socket replacement, independent of quality.
  for(let i=1;i<=5;i++){
   await page.evaluate(()=>(window as any).__resourceProof.gear(true));await snap('boots-on-'+i);
   await page.evaluate(()=>(window as any).__resourceProof.gear(false));const s=await snap('boots-off-'+i);expect(s.meshes).toBe(first.meshes);
  }
  const release=await page.evaluate(()=>(window as any).__resourceProof.inspect());samples.push({label:'released',...release});expect(release.activeAfter).toEqual(none);
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/tier-gear-receipt.json',JSON.stringify({samples,errors,limits:'Same actual rig, detached renderer, isolated tier and equipment changes. Memory counters diagnostic only, no environment or native devices.'},null,2));await browser.close();}
});
