import {test,expect,chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {APP,SWIFT} from './helpers/touch';
test('Agent01 actual finished shirt material and lighting isolation',async()=>{
 test.setTimeout(240000);
 const browser=await chromium.launch({headless:true,args:SWIFT});
 const page=await browser.newPage({viewport:{width:960,height:640}}),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const dir='test-results/textile-lighting';mkdirSync(dir,{recursive:true});const rows:unknown[]=[];
 try{
  await page.goto(APP+'review-fixtures/textile-proof.html');
  await page.waitForFunction(()=>!!(window as any).__textileProof,null,{timeout:60000});
  for(const light of ['key','soft'])for(const angle of [0,Math.PI])for(const mode of ['original','no-normal','constant-roughness','matte','flat-color','unlit']){
   const s=await page.evaluate(([mode,angle,light])=>(window as any).__textileProof.sample(mode,angle,light),[mode,angle,light]);
   expect(s.geometry.vertices).toBe(2412);expect(s.geometry.triangles).toBe(3688);expect(s.pixels).toBeGreaterThan(1000);expect(s.p99).toBeGreaterThanOrEqual(s.p50);rows.push(s);
   await page.screenshot({path:dir+'/'+light+'-'+(angle===0?'front':'rear')+'-'+mode+'.png',scale:'css',timeout:30000});
  }
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({rows,errors,limits:'Detached synthetic anchor fixture, same actual garment factory, artificial light and fixed pose; not production material or physical device approval.'},null,2));await browser.close();}
});
