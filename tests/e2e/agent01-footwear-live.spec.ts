import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 live equipment ownership: empty, trail boots, waxed boots, empty',async()=>{
 test.setTimeout(360000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&heroart=1&heromotion=1&herooutfit=upper&herolower=tailored&herowaist=fitted');
 const dir='test-results/footwear-ownership';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const samples:any[]=[];
 const read=()=>page.evaluate(()=>{const tf=(window as any).__tf,s=(window as any).__tfHeroArt;return {active:s.lowerActive,feet:s.lowerFootwear,equipped:tf.state.equipment?.feet??null,frames:s.actionFrames,error:s.lowerError,anim:tf.state.player.anim,pose:tf.joints('hero').anim};});
 const setFoot=async(id:string|null)=>page.evaluate(id=>{const tf=(window as any).__tf;tf.state.equipment={...tf.state.equipment};if(id)tf.state.equipment.feet=id;else delete tf.state.equipment.feet;},id);
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
   tf.state.cameraMode='third';tf.turnHeroAround(false);
   const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
   for(const h of tf.state.horses){h.x=90;h.z=90;}
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';},100);
  });
  await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(1);
  await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
  for(const [label,id] of [['empty',null],['trail','trail_boots'],['waxed','waxed_boots'],['restored',null]] as const){
   const before=await read();await setFoot(id);
   await expect.poll(async()=>{const s=await read();return s.frames>before.frames&&s.feet.length===2&&s.feet.every((f:any)=>f.socket.startsWith('gear-boot-')&&f.baseVisible.length===2&&f.baseVisible.every((v:boolean)=>v===!id)&&JSON.stringify(f.worn)===JSON.stringify(id?['gear:'+id]:[]));},{timeout:60000}).toBe(true);
   const s=await read();expect(s.equipped).toBe(id);expect(s.error).toBe('');
   await page.evaluate(()=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+Math.PI/4,at=[p.position.x,p.position.y-.75,p.position.z];tf.camAt([at[0]+Math.sin(t)*1.1,at[1]+.035,at[2]+Math.cos(t)*1.1],at);});
   await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+label+'.png',timeout:60000,scale:'css'});samples.push({label,...await read()});
  }
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({samples,errors,final:await read().catch(()=>null)},null,2));await browser.close();}
});
