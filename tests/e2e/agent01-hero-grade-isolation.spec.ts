import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
// Test-only CSS isolation. No renderer, material or lighting ownership changes.
test('Agent01 same-scene day and dusk screen grade separation',async()=>{
 test.setTimeout(480000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herolower=tailored&herowaist=fitted');
 const dir='test-results/hero-grade-isolation';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];const samples:unknown[]=[];page.on('pageerror',e=>errors.push(e.message));
 const read=()=>page.evaluate(()=>{
  const tf=(window as any).__tf,s=(window as any).__tfHeroArt,p=tf.state.player;
  const layer=(id:string)=>{const el=document.getElementById(id);if(!el)return null;const c=getComputedStyle(el);return {display:c.display,visibility:c.visibility,background:c.background,opacity:c.opacity,mixBlendMode:c.mixBlendMode};};
  const i=tf.sceneInfo();return {position:{...p.position},yaw:p.yaw,time:tf.state.timeOfDay,weather:tf.state.weather,anim:p.anim,pose:tf.joints('hero').anim,gear:{...tf.state.equipment},exposure:i.exposure,grade:i.grade,drawCalls:i.drawCalls,triangles:i.triangles,
   overlay:layer('tf-grade'),sunGlow:layer('sun-glow'),fireGlow:layer('fire-glow'),active:[s.authoredActive,s.atlasActive,s.eyeOpticsActive,s.upperActive,s.lowerActive]};
 });
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
   tf.state.cameraMode='third';tf.turnHeroAround(false);tf.goCamp();tf.state.equipment={};tf.state.hotbar[tf.state.hotbarIndex]=null;
   (window as any).__gradeHour=.5;
   setInterval(()=>{
    const p=tf.state.player,c=tf.state.companion,j=tf.state.companions.jacqueline;
    c.carried=false;c.x=p.position.x+16;c.z=p.position.z+16;c.y=tf.game.heightAt(c.x,c.z);
    j.x=p.position.x-16;j.z=p.position.z-16;j.y=tf.game.heightAt(j.x,j.z);
    tf.state.quests.scenes.length=0;tf.state.timeOfDay=(window as any).__gradeHour;tf.state.weather='clear';
    const at=[p.position.x,p.position.y+.52,p.position.z],angle=p.yaw+.30;tf.camAt([at[0]+Math.sin(angle)*1.18,at[1]+.03,at[2]+Math.cos(angle)*1.18],at);
   },50);
  });
  await expect.poll(async()=> (await read()).active,{timeout:60000}).toEqual([1,1,1,1,1]);
  await page.addStyleTag({content:'#ui-root{visibility:hidden!important} #fire-glow{visibility:hidden!important}'});
  for(const [label,hour] of [['day',.5],['gold',.72],['dusk',.76],['night',.85]] as const){
   await page.evaluate(h=>{(window as any).__gradeHour=h;},hour);
   await expect.poll(async()=>Math.abs((await read()).time-hour),{timeout:30000}).toBeLessThan(.001);
   let baseline:Awaited<ReturnType<typeof read>>|undefined;
   for(const mode of ['original','no-grade','no-grade-glow'] as const){
    const style=await page.addStyleTag({content:mode==='original'?'/* original control: no CSS override */':mode==='no-grade'?'#tf-grade{visibility:hidden!important}':'#tf-grade,#sun-glow{visibility:hidden!important}'});
    try{
     await page.waitForTimeout(400);const before=await read();
     if(baseline===undefined)baseline=before;
     // The simulation advances a tiny fraction of the day between interval resets.
     // Bound this physical difference explicitly, rather than demanding bit equality.
     expect(Math.abs(before.exposure-baseline.exposure)).toBeLessThan(.0001);
     expect(Math.abs(before.time-hour)).toBeLessThan(.0001);
     expect(before.position).toEqual(baseline.position);expect(before.yaw).toBe(baseline.yaw);
     expect(before.gear).toEqual(baseline.gear);expect(before.weather).toBe(baseline.weather);
     expect(before.active).toEqual([1,1,1,1,1]);
     if(mode!=='original')expect(before.overlay?.visibility).toBe('hidden');
     if(mode==='no-grade-glow'&&before.sunGlow)expect(before.sunGlow.visibility).toBe('hidden');
     await page.screenshot({path:dir+'/'+label+'-'+mode+'.png',scale:'css',timeout:60000});
     const after=await read();samples.push({label,mode,before,after});
     expect(Math.abs(after.exposure-before.exposure)).toBeLessThan(.0001);
     expect(Math.abs(after.time-hour)).toBeLessThan(.0001);expect(after.position).toEqual(before.position);
    }finally{await style.evaluate(e=>e.remove());}
   }
  }
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({samples,errors,limitations:'Original control excludes fire glow for matched comparisons; game lighting/exposure kept unchanged; CSS-only intervention, not production shader change; animation not frozen; software WebGL'},null,2));await browser.close();}
});
