import {test,expect} from '@playwright/test';
import {launch} from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 live action: independent prop curl and exertion signal',async()=>{
 test.setTimeout(240000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herooutfit=tailored&heromotion=1');
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;
   document.getElementById('tutSkip')?.click();
   tf.command({type:'setQuality',q:'high'});
   tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',height:.5,build:.5,top:'long',bottom:'jeans',shoes:'boots'};
   tf.state.cameraMode='third';
   const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
   (window as any).__reviewTime=.5;
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=(window as any).__reviewTime;},100);
  });
  const stats=()=>page.evaluate(()=>{const s=(window as any).__tfHeroArt;return {mode:s.actionMode,left:s.gripLeft,right:s.gripRight,frames:s.actionFrames};});
  await expect.poll(async()=>(await stats()).frames,{timeout:45000}).toBeGreaterThan(0);
  const props=(tool:string|null,time:number)=>page.evaluate(([tool,time])=>{
   const tf=(window as any).__tf;
   tf.state.hotbar[tf.state.hotbarIndex]=tool;
   (window as any).__reviewTime=time;
  },[tool,time]);
  const grips=()=>stats().then(s=>[s.left>0,s.right>0]);
  await props(null,.5);await expect.poll(grips,{timeout:30000}).toEqual([false,false]);
  await props('axe',.5);await expect.poll(grips,{timeout:30000}).toEqual([false,true]);
  await page.screenshot({path:'test-results/agent01-action-right-prop.png'});
  await props(null,.95);await expect.poll(grips,{timeout:30000}).toEqual([true,false]);
  await page.screenshot({path:'test-results/agent01-action-left-prop.png'});
  await props('axe',.95);await expect.poll(grips,{timeout:30000}).toEqual([true,true]);
  await props(null,.5);await expect.poll(grips,{timeout:30000}).toEqual([false,false]);
  // DesktopInput.sample() -> ActionRouter.update() replaces deskState before
  // simulation. Drive the same held-key path as lead-pc-input, not __tf.move.
  await page.evaluate(()=>{
   const tf=(window as any).__tf;
   tf.command({type:'openPanel',panel:null});
   tf.goCamp();
   (document.activeElement as HTMLElement|null)?.blur();
  });
  const motion=()=>page.evaluate(()=>{
   const tf=(window as any).__tf,p=tf.state.player,j=tf.joints('hero');
   return {x:p.position.x,z:p.position.z,anim:p.anim,pose:j.anim,velocity:j.speed,
     mode:(window as any).__tfHeroArt.actionMode,panel:tf.state.panel,
     sprinting:p.sprinting,grounded:p.grounded,inWater:p.inWater,stamina:tf.state.vitals.stamina,
     input:document.documentElement.dataset.input};
  });
  await expect.poll(async()=>(await motion()).panel,{timeout:15000}).toBeNull();
  const origin=await motion();
  await page.keyboard.down('Shift');
  await page.keyboard.down('KeyW');
  try{
   await expect.poll(async()=>(await motion()).input,{timeout:15000}).toBe('kbm');
   await expect.poll(async()=>{const s=await motion();return Math.hypot(s.x-origin.x,s.z-origin.z);},{timeout:30000}).toBeGreaterThan(.5);
   // Report sim, pose and art as independent stages in CI, with full failure state.
   await expect.poll(async()=>{
    const s=await motion();
    return {sim:['run','sprint'].includes(s.anim),pose:s.pose===s.anim,art:s.mode==='effort'};
   },{timeout:30000}).toEqual({sim:true,pose:true,art:true});
   await page.screenshot({path:'test-results/agent01-action-run.png'});
  }catch(error){
   console.error('AGENT01_MOTION_FAILURE',JSON.stringify({origin,last:await motion()}));
   throw error;
  }finally{
   await page.keyboard.up('KeyW');
   await page.keyboard.up('Shift');
  }
  await expect.poll(async()=>(await motion()).anim,{timeout:30000}).toBe('idle');
  await expect.poll(async()=>(await stats()).mode,{timeout:30000}).toBe('quiet');
  expect(errors).toEqual([]);
 }finally{await browser.close();}
});
