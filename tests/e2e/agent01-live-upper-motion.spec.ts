import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
const look={gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
for(const contour of [false,true]){
 const upper=true;
 test('Agent01 bounded live upper contour '+contour,async()=>{
  test.setTimeout(420000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit='+'upper'+(contour?'&herouppermotion=1':''));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/live-upper-motion';mkdirSync(dir,{recursive:true});
  const mode=contour?'contour':'control',samples:unknown[]=[];
  const read=()=>page.evaluate(()=>{
   const tf=(window as any).__tf,s=(window as any).__tfHeroArt,p=tf.state.player;
   return {active:s.upperActive,mounts:s.upperMounts,tailored:s.tailoredActive,vertices:s.upperVertices,triangles:s.upperTriangles,bones:s.upperBones,cuffs:s.upperCuffTriangles,pattern:s.upperPatternVertices,collar:s.upperCollarVertices,
    errors:[s.upperError,s.tailoredError,s.authoredError,s.atlasError,s.eyeError,s.neckError],names:tf.rigInfo().hero.names,
    contour:s.upperMotionActive,changed:s.upperMotionChanged,delta:s.upperMotionDelta,frames:s.upperMotionFrames,weights:s.upperMotionWeights,head:s.authoredActive,neck:s.neckActive,atlas:s.atlasActive,eyes:s.eyeOpticsActive,action:s.actionMode,anim:p.anim,pose:tf.joints('hero').anim,grip:[s.gripLeft>0,s.gripRight>0],cpuMs:s.ms};
  });
  const waitMode=async(on:boolean)=>expect.poll(async()=>{const s=await read();return [s.active,s.tailored];},{timeout:60000}).toEqual(on?(upper?[1,0]:[0,1]):[0,0]);
  const setLook=(patch:object)=>page.evaluate(patch=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,...patch};},patch);
  const checkUpper=async()=>{
   const s=await read();
   expect([s.vertices,s.triangles,s.bones,s.cuffs,s.pattern,s.collar]).toEqual([2412,3688,5,672,651,60]);
   expect(s.names.filter((n:string)=>n==='art12-continuous-upper-shirt')).toHaveLength(1);
   expect(s.names.filter((n:string)=>n==='art-hero-weighted-leg')).toHaveLength(2);
   expect(s.names).not.toContain('hero-connected-outfit-pilot');
   expect(s.contour).toBe(contour?1:0);if(contour){expect(s.changed).toBeGreaterThan(0);expect(s.delta).toBeGreaterThan(0);expect(s.delta).toBeLessThan(.02);}
   expect(s.head).toBe(1);expect(s.neck).toBe(1);expect(s.atlas).toBe(1);expect(s.eyes).toBe(1);
  };
  try{
   await page.evaluate(look=>{
    const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;tf.state.heroLook={...tf.state.heroLook,...look};
    tf.state.cameraMode='third';tf.turnHeroAround(false);const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    (window as any).__reviewTime=.5;
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=(window as any).__reviewTime;tf.state.weather='clear';},100);
   },look);
   await waitMode(true);
   await expect.poll(async()=>{const s=await read();return [s.head,s.neck,s.atlas,s.eyes];},{timeout:60000}).toEqual([1,1,1,1]);
   if(upper)await checkUpper();
   await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
   for(const [label,angle,height,dist] of [['front',0,.23,1.55],['profile',Math.PI/2,.23,1.55],['rear',Math.PI,.23,1.55],['whole',Math.PI/4,-.12,3.1]] as const){
    await page.evaluate(([angle,h,d])=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+angle,at=[p.position.x,p.position.y+h,p.position.z];tf.camAt([at[0]+Math.sin(t)*d,at[1]+.035,at[2]+Math.cos(t)*d],at);},[angle,height,dist]);
    await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+mode+'-'+label+'.png',timeout:60000,scale:'css'});samples.push({label,...await read()});
    if(upper)await checkUpper();
   }
   if(upper){
    const props=(tool:string|null,time:number)=>page.evaluate(([tool,time])=>{const tf=(window as any).__tf;tf.state.hotbar[tf.state.hotbarIndex]=tool;(window as any).__reviewTime=time;},[tool,time]);
    await props('axe',.95);await expect.poll(async()=>(await read()).grip,{timeout:30000}).toEqual([true,true]);
    if(contour)await expect.poll(async()=>(await read()).weights,{timeout:30000}).toEqual([0,0,0,0]);
    samples.push({label:'held-props',...await read()});
    await props(null,.5);
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.camAt(null);tf.command({type:'openPanel',panel:null});tf.goCamp();(document.activeElement as HTMLElement|null)?.blur();});
    await page.keyboard.down('Shift');await page.keyboard.down('KeyW');
    try{
     await expect.poll(async()=>{const s=await read();return ['run','sprint'].includes(s.anim)&&s.pose===s.anim&&s.action==='effort'&&s.active===1;},{timeout:45000}).toBe(true);
     if(contour)await expect.poll(async()=>{const s=await read();return s.frames>0&&s.weights[2]>0;},{timeout:30000}).toBe(true);
     samples.push({label:'run',...await read()});await page.screenshot({path:dir+'/'+mode+'-run.png',timeout:60000,scale:'css'});
    }finally{await page.keyboard.up('KeyW');await page.keyboard.up('Shift');}
    await setLook({top:'tee'});await waitMode(false);
    await expect.poll(async()=>(await read()).names.includes('art12-continuous-upper-shirt'),{timeout:45000}).toBe(false);
    await setLook(look);await waitMode(true);
    await expect.poll(async()=>{const s=await read();return [s.head,s.neck,s.atlas,s.eyes];},{timeout:60000}).toEqual([1,1,1,1]);await checkUpper();
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));await waitMode(false);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));await waitMode(true);
    await expect.poll(async()=>{const s=await read();return [s.head,s.neck,s.atlas,s.eyes];},{timeout:60000}).toEqual([1,1,1,1]);await checkUpper();
    samples.push({label:'restored-high',...await read()});
   }
   expect((await read()).errors).toEqual(['','','','','','']);expect(errors).toEqual([]);
  }finally{writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,samples,errors,final:await read().catch(()=>null)},null,2));await browser.close();}
 });
}
