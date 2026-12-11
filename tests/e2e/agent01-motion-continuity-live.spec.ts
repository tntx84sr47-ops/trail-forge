import {test,expect} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 live cosmetic motion rebase on camp return',async()=>{
 test.setTimeout(240000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&heroart=1&heromotion=1');
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const receipt:any={};
 const read=()=>page.evaluate(()=>{const tf=(window as any).__tf,p=tf.state.player,s=(window as any).__tfHeroArt;
  return {x:p.position.x,z:p.position.z,anim:p.anim,pose:tf.joints('hero').anim,frames:s.actionFrames,rebases:s.motionRebases,last:s.motionLastRebase,mode:s.actionMode};
 });
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();
   tf.command({type:'openPanel',panel:null});tf.command({type:'setQuality',q:'high'});tf.state.batterySaver=false;
   tf.state.cameraMode='third';tf.state.hotbar[tf.state.hotbarIndex]=null;
   const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;},100);
  });
  await expect.poll(async()=>(await read()).frames,{timeout:45000}).toBeGreaterThan(3);
  await expect.poll(async()=>{const p=await read();return Math.hypot(p.x-40,p.z-40);},{timeout:45000}).toBeLessThan(2);
  receipt.before=await read();
  // Existing game debug return-to-camp entry point, no injected motion signal.
  await page.evaluate(()=> (window as any).__tf.goCamp());
  await expect.poll(async()=>{const p=await read();return Math.hypot(p.x-receipt.before.x,p.z-receipt.before.z);},{timeout:45000}).toBeGreaterThan(20);
  await expect.poll(async()=>(await read()).rebases,{timeout:45000}).toBeGreaterThan(receipt.before.rebases);
  receipt.after=await read();
  expect(receipt.after.last).toMatchObject({speed:0,accel:0,turn:0});
  await expect.poll(async()=>{const p=await read();return [p.anim,p.pose,p.mode];},{timeout:45000}).toEqual(['idle','idle','quiet']);
  await page.screenshot({path:'test-results/agent01-motion-return-camp.png',timeout:60000});
  expect(errors).toEqual([]);
 }finally{receipt.final=await read().catch(()=>null);receipt.errors=errors;writeFileSync('test-results/agent01-motion-continuity-live.json',JSON.stringify(receipt,null,2));await browser.close();}
});
