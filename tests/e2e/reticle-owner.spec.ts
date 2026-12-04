import {test,expect} from '@playwright/test';
import {launch,tap,centerOf} from './helpers/touch';
import {mkdirSync} from 'node:fs';
test('compact owner reticle, actual 956x440 touch client',async()=>{
 test.setTimeout(360000);
 mkdirSync('qa-output',{recursive:true});
 const {browser,page,cdp}=await launch({width:956,height:440},'?gpu=1');
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const command=(c:unknown)=>page.evaluate(c=>(window as any).__tf.command(c),c);
 const selected=(tool:string)=>page.waitForFunction(t=>{const s=(window as any).__tf.state;return s.hotbar[s.hotbarIndex]===t},tool,{timeout:30000});
 const dot=page.locator('#centerDot'),ring=page.locator('#reticle');
 async function select(slot:number,tool:string){
  const sel='#hotbar [data-h="'+slot+'"]';
  await page.waitForSelector(sel,{state:'visible',timeout:30000});
  await tap(cdp,await centerOf(page,sel),80);await selected(tool);
 }
 async function centerAndSize(sel:string,size:number,opacity:number){
  const m=await page.locator(sel).evaluate(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return {width:b.width,height:b.height,x:b.x+b.width/2,y:b.y+b.height/2,opacity:Number(s.opacity)}});
  expect(m.width).toBe(size);expect(m.height).toBe(size);
  expect(Math.abs(m.x-478)).toBeLessThanOrEqual(1);expect(Math.abs(m.y-220)).toBeLessThanOrEqual(1);
  expect(m.opacity).toBeLessThanOrEqual(opacity);
 }
 try{
  await page.evaluate(()=>{document.getElementById('tutSkip')?.click();const tf=(window as any).__tf;tf.state.panel=null;tf.state.dialog=null;});
  await select(0,'axe');await expect(dot).toBeHidden();await expect(ring).toBeHidden();
  await command({type:'move',x:0,z:1,sprint:true});await page.waitForTimeout(1200);
  await expect(dot).toBeHidden();await expect(ring).toBeHidden();
  await command({type:'move',x:0,z:0,sprint:false});
  await page.screenshot({path:'qa-output/reticle-traversal.png',timeout:120000});
  await select(1,'pick');await expect(dot).toBeHidden();
  await select(5,'lasso');await expect(dot).toBeHidden();
  await select(3,'dart_rifle');
  await expect(dot).toBeVisible({timeout:60000});await expect(ring).toBeHidden();
  await centerAndSize('#centerDot',3,.82);
  await page.screenshot({path:'qa-output/reticle-hip.png',timeout:120000});
  await command({type:'aim',on:true});await expect(ring).toBeVisible({timeout:60000});
  await centerAndSize('#centerDot',3,.82);await centerAndSize('#reticle',14,.82);
  await page.screenshot({path:'qa-output/reticle-ads.png',timeout:120000});
  await command({type:'openPanel',panel:'inventory'});await expect(dot).toBeHidden();await expect(ring).toBeHidden();
  expect(errors).toEqual([]);
 }finally{await browser.close();}
});
