import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
for(const atlas of [false,true]){
 test('Agent01 joint atlas and eye optics '+atlas,async()=>{
  test.setTimeout(420000);
  const flags='?jac=0&gpu=1&herohead=authored&herooutfit=tailored&herohair=regional&heroneck=bridge&heromotion=1'+'&heroeyes=optics'+(atlas?'&heroskin=atlas':'');
  const {browser,page}=await launch({width:956,height:440},flags);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/joint-atlas-eye';mkdirSync(dir,{recursive:true});const mode=atlas?'atlas':'baseline';const samples:unknown[]=[];
  const read=()=>page.evaluate(()=>{const s=(window as any).__tfHeroArt;return {active:s.atlasActive,status:s.atlasStatus,samples:s.atlasSamples,edgeCount:s.atlasEdgeCount,colorError:s.atlasColorEdgeError,error:s.atlasError,neck:s.neckActive,neckError:s.neckEdgeError,hair:s.regionalHairActive,eyes:s.eyeOpticsActive,eyeVertices:s.eyeVertices,eyeTriangles:s.eyeTriangles,lashes:s.eyeLashTriangles,eyeFrames:s.eyeFrames,eyeError:s.eyeError,targetError:s.eyeTargetError};});
  const setSkin=async(skin:number)=>page.evaluate(skin=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,skin};},skin);
  try{
   await page.evaluate(()=>{
    const tf=(window as any).__tf;
    document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
    tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5,skin:1};
    tf.state.cameraMode='third';tf.turnHeroAround(false);
    const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';tf.state.player.yaw=0;},100);
   });
   await expect.poll(async()=>(await read()).neck,{timeout:60000}).toBe(1);
   await expect.poll(async()=>(await read()).hair,{timeout:45000}).toBe(1);
   await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(atlas?1:0);
   const assertEyes=async()=>{
    const s=await read();expect(s.eyes).toBe(1);expect(s.eyeVertices).toBe(96);expect(s.eyeTriangles).toBe(172);
    expect(s.lashes).toBeGreaterThan(0);expect(s.eyeFrames).toBeGreaterThan(0);
    expect(s.targetError).toBeLessThan(1e-6);expect(s.eyeError).toBe('');
   };
   await expect.poll(async()=>(await read()).eyes,{timeout:60000}).toBe(1);
   await expect.poll(async()=>(await read()).eyeFrames,{timeout:45000}).toBeGreaterThan(1);
   await assertEyes();
   const assertCalibrated=async()=>{
    const s=await read();expect(s.status).toBe('ready');expect(s.samples).toBeGreaterThanOrEqual(12);expect(s.edgeCount).toBe(46);expect(s.colorError).toBeLessThan(1e-6);expect(s.neckError).toBeLessThan(1e-5);expect(s.error).toBe('');
   };
   if(atlas)await assertCalibrated();
   await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
   for(const [label,angle] of [['front',0],['profile',Math.PI/2],['rear',Math.PI],['three-quarter',Math.PI/4]] as const){
    await page.evaluate(angle=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+angle,at=[p.position.x,p.position.y+.57,p.position.z];tf.camAt([at[0]+Math.sin(t)*.88,at[1]+.035,at[2]+Math.cos(t)*.88],at);},angle);
    await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+mode+'-'+label+'.png',timeout:60000,scale:'css'});
    samples.push({label,...await read()});if(atlas)await assertCalibrated();await assertEyes();
   }
   if(atlas){
    await setSkin(4);await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(0);
    await expect.poll(async()=>(await read()).neck,{timeout:45000}).toBe(1);
    await expect.poll(async()=>(await read()).eyes,{timeout:60000}).toBe(1);await expect.poll(async()=>(await read()).eyeFrames,{timeout:45000}).toBeGreaterThan(1);await assertEyes();
    await setSkin(1);await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(1);await assertCalibrated();
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));
    await expect.poll(async()=>(await read()).active,{timeout:45000}).toBe(0);
    await expect.poll(async()=>(await read()).eyes,{timeout:45000}).toBe(0);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));
    await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(1);await assertCalibrated();
   }
   await expect.poll(async()=>(await read()).eyes,{timeout:60000}).toBe(1);
   await expect.poll(async()=>(await read()).eyeFrames,{timeout:45000}).toBeGreaterThan(1);await assertEyes();
   expect((await read()).error).toBe('');expect(errors).toEqual([]);
  }finally{
   writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,samples,errors,final:await read().catch(()=>null)},null,2));await browser.close();
  }
 });
}
