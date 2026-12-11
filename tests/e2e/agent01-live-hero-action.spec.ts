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
  await page.evaluate(()=> (window as any).__tf.command({type:'move',x:1,z:0,sprint:true}));
  await expect.poll(async()=>(await stats()).mode,{timeout:30000}).toBe('effort');
  await page.screenshot({path:'test-results/agent01-action-run.png'});
  await page.evaluate(()=> (window as any).__tf.command({type:'move',x:0,z:0,sprint:false}));
  await expect.poll(async()=>(await stats()).mode,{timeout:30000}).toBe('quiet');
  expect(errors).toEqual([]);
 }finally{await browser.close();}
});
