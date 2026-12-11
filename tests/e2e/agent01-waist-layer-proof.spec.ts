import {test,expect,chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {APP,SWIFT} from './helpers/touch';
test('Agent01 waist layer isolation using exact full-intake garment factories',async()=>{
 test.setTimeout(240000);
 const browser=await chromium.launch({headless:true,args:SWIFT});const page=await browser.newPage({viewport:{width:960,height:640}});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const dir='test-results/waist-layer-proof';mkdirSync(dir,{recursive:true});const samples:unknown[]=[];
 try{
  await page.goto(APP+'review-fixtures/waist-layer-proof.html');
  await page.waitForFunction(()=>!!(window as any).__waistProof,null,{timeout:60000});
  for(const pose of ['rest','stride-a','stride-b'])for(const mode of ['all','no-belt','shirt-only','trousers-only','belt-only']){
   const s=await page.evaluate(([p,m])=>(window as any).__waistProof.sample(p,m,Math.PI),[pose,mode]);
   expect(s.upper.count).toBe(38);expect(s.lower.count).toBe(38);expect(s.triangles).toBeGreaterThan(0);
   for(const ring of [s.upper,s.lower])expect(ring.rows.every((q:any)=>[q.x,q.y,q.z,q.radius].every(Number.isFinite)&&(q.clearance===null||Number.isFinite(q.clearance)))).toBe(true);
   samples.push(s);await page.screenshot({path:dir+'/'+pose+'-'+mode+'.png',scale:'css',timeout:30000});
  }
  for(const pose of ['rest','stride-a','stride-b']){
   samples.push(await page.evaluate(p=>(window as any).__waistProof.sample(p,'all',0),pose));
   await page.screenshot({path:dir+'/'+pose+'-front.png',scale:'css',timeout:30000});
  }
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({samples,errors,limits:'Synthetic anchor pose, exact factories, LBS only, no gameplay, surface radial rays not full mesh collision proof; layer removal diagnostic only.'},null,2));await browser.close();}
});
