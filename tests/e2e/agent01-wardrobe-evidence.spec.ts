import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
// Evidence only: real gameplay and real equipment, no production scene edits.
test('Agent01 matched wardrobe, daylight and tracked motion evidence',async()=>{
 test.setTimeout(600000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herolower=tailored&herowaist=fitted');
 const dir='test-results/wardrobe-evidence';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const samples:any[]=[];
 const read=()=>page.evaluate(()=>{
  const tf=(window as any).__tf,s=(window as any).__tfHeroArt,p=tf.state.player,info=tf.sceneInfo(),cam=(window as any).__wardrobeCamera;
  const c=tf.state.companion,j=tf.state.companions.jacqueline;
  return {position:{...p.position},yaw:p.yaw,anim:p.anim,pose:tf.joints('hero').anim,mode:s.actionMode,grips:[s.gripLeft,s.gripRight],campDistance:Math.hypot(p.position.x-tf.state.camp.x,p.position.z-tf.state.camp.z),quality:tf.state.quality,time:tf.state.timeOfDay,weather:tf.state.weather,gear:{...tf.state.equipment},
   upper:s.upperActive,lower:s.lowerActive,head:s.authoredActive,neck:s.neckActive,atlas:s.atlasActive,eyes:s.eyeOpticsActive,feet:s.lowerFootwear,
   errors:[s.upperError,s.lowerError,s.authoredError,s.neckError,s.atlasError,s.eyeError],cam:cam?{...cam}:null,
   companionDistance:Math.hypot(c.x-p.position.x,c.z-p.position.z),jacDistance:Math.hypot(j.x-p.position.x,j.z-p.position.z),artMs:s.ms,
   scene:{drawCalls:info.drawCalls,triangles:info.triangles,geometries:info.geometries,textures:info.textures,exposure:info.exposure,groundCover:info.groundCover}};
 });
 const camera=async(angle:number,height:number,dist:number)=>page.evaluate(([angle,height,dist])=>{(window as any).__wardrobeCamera={angle,height,dist};},[angle,height,dist]);
 const gear=async(id:string|null)=>page.evaluate(id=>{const tf=(window as any).__tf;tf.state.equipment={...tf.state.equipment};if(id)tf.state.equipment.feet=id;else delete tf.state.equipment.feet;},id);
 const capture=async(label:string)=>{await page.waitForTimeout(400);const before=await read();await page.screenshot({path:dir+'/'+label+'.png',timeout:60000,scale:'css'});const after=await read();samples.push({label,before,after});return after;};
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
   tf.state.cameraMode='third';tf.turnHeroAround(false);tf.goCamp();tf.state.equipment={};
   (window as any).__wardrobeTime=.5;
   (window as any).__wardrobeCamera={angle:0,height:-.1,dist:2.6};
   // Test-only positioning, not a change to NPC behavior or render visibility.
   setInterval(()=>{
    const p=tf.state.player,c=tf.state.companion,j=tf.state.companions.jacqueline;
    c.carried=false;c.x=p.position.x+16;c.z=p.position.z+16;c.y=tf.game.heightAt(c.x,c.z);
    j.x=p.position.x-16;j.z=p.position.z-16;j.y=tf.game.heightAt(j.x,j.z);
    tf.state.quests.scenes.length=0;tf.state.timeOfDay=(window as any).__wardrobeTime;tf.state.weather='clear';
    const cam=(window as any).__wardrobeCamera;if(cam){const t=p.yaw+cam.angle,at=[p.position.x,p.position.y+cam.height,p.position.z];tf.camAt([at[0]+Math.sin(t)*cam.dist,at[1]+.035,at[2]+Math.cos(t)*cam.dist],at);}
   },50);
  });
  await expect.poll(async()=>page.evaluate(()=>{const s=(window as any).__tfHeroArt;return [s.upperActive,s.lowerActive,s.authoredActive,s.neckActive,s.atlasActive,s.eyeOpticsActive];}),{timeout:60000}).toEqual([1,1,1,1,1,1]);
  await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
  for(const [label,id] of [['empty',null],['trail','trail_boots'],['waxed','waxed_boots'],['restored',null]] as const){
   await gear(id);
   await expect.poll(async()=>page.evaluate(id=>{const s=(window as any).__tfHeroArt;return s.lowerFootwear?.length===2&&s.lowerFootwear.every((f:any)=>f.baseVisible.length===2&&f.baseVisible.every((v:boolean)=>v===!id)&&JSON.stringify(f.worn)===JSON.stringify(id?['gear:'+id]:[]));},id),{timeout:60000}).toBe(true);
   for(const [name,angle,h,d] of [['boots-front',0,-.72,1.05],['boots-rear',Math.PI,-.72,1.05],['waist',Math.PI,-.15,1.4]] as const){await camera(angle,h,d);await capture(label+'-'+name);}
  }
  for(const [label,t] of [['day',.5],['evening',.76]] as const){
   await page.evaluate(t=>{(window as any).__wardrobeTime=t;},t);
   for(const [name,angle,h,d] of [['portrait',0,.6,.88],['shoulder',Math.PI/2,.38,1.2],['full-rear',Math.PI,-.12,2.65]] as const){await camera(angle,h,d);await capture(label+'-'+name);}
  }
  // Actual held keyboard input with a following free camera, not fixed world coordinates.
  // Prior capture walked toward the tent and the waist camera entered its wall.
  // Start outside the camp, facing away, and reset to daylight for readability.
  await page.evaluate(()=>{
   const tf=(window as any).__tf,p=tf.state.player,c=tf.state.camp;
   const yaw=Math.atan2(p.position.x-c.x,p.position.z-c.z);
   p.position.x=c.x+16*Math.sin(yaw);p.position.z=c.z+16*Math.cos(yaw);
   p.position.y=tf.game.heightAt(p.position.x,p.position.z)+1;p.yaw=yaw;
   if(Array.isArray(tf.state.hotbar))tf.state.hotbar[tf.state.hotbarIndex]=null;
   (window as any).__wardrobeTime=.5;
   tf.command({type:'openPanel',panel:null});(document.activeElement as HTMLElement|null)?.blur();
  });
  await expect.poll(async()=>page.evaluate(()=>{const tf=(window as any).__tf,p=tf.state.player,c=tf.state.camp;return Math.hypot(p.position.x-c.x,p.position.z-c.z);}),{timeout:30000}).toBeGreaterThan(14);
  await page.keyboard.down('Shift');await page.keyboard.down('KeyW');
  try{
   await expect.poll(async()=>page.evaluate(()=>{const tf=(window as any).__tf,s=(window as any).__tfHeroArt;return ['run','sprint'].includes(tf.state.player.anim)&&tf.joints('hero').anim===tf.state.player.anim&&s.actionMode==='effort';}),{timeout:45000}).toBe(true);
   for(const [label,angle,h,d] of [['run-knee',Math.PI/2,-.43,1.25],['run-waist',Math.PI/4,-.1,1.6],['run-shoulder',Math.PI/2,.37,1.2]] as const){await camera(angle,h,d);const s=await capture(label);expect(['run','sprint']).toContain(s.anim);expect(s.campDistance).toBeGreaterThan(10);}
  }finally{await page.keyboard.up('KeyW');await page.keyboard.up('Shift');}
  expect((await read()).errors).toEqual(['','','','','','']);expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({samples,errors,final:await read().catch(()=>null),limits:'test-only equipment/companion/camera positioning; ground cover retained; no pixel or real hardware acceptance'},null,2));await browser.close();}
});
