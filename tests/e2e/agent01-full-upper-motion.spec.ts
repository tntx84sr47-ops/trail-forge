import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
const look={gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
for(const dqs of [false,true]){
 const lower=true;
 test('Agent01 full hero with upper motion '+dqs,async()=>{
  test.setTimeout(420000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroneckroot=fit&heronecktaper=1&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herouppermotion=1'+'&herolower=tailored&herowaist=fitted'+(dqs?'&herodeform=dqs':''));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/full-upper-motion';mkdirSync(dir,{recursive:true});const mode=dqs?'dqs':'linear',samples:unknown[]=[];
  const read=()=>page.evaluate(()=>{
   const tf=(window as any).__tf,s=(window as any).__tfHeroArt,p=tf.state.player;
   return {upper:s.upperActive,lower:s.lowerActive,mounts:s.lowerMounts,vertices:s.lowerVertices,triangles:s.lowerTriangles,bones:s.lowerBones,waist:s.lowerWaist,ankle:s.lowerAnkleFit,boots:s.lowerBootMeshes,bootTriangles:s.lowerBootTriangles,beltTriangles:s.lowerBeltTriangles,dqs:s.lowerDqs,rigid:s.lowerDqsRigid,dqsUpdates:s.lowerDqsUpdates,dqsMs:s.lowerDqsMs,
    errors:[s.lowerError,s.upperError,s.tailoredError,s.authoredError,s.neckError,s.atlasError,s.eyeError],
    names:tf.rigInfo().hero.names,head:s.authoredActive,neck:s.neckActive,atlas:s.atlasActive,eyes:s.eyeOpticsActive,anim:p.anim,pose:tf.joints('hero').anim,action:s.actionMode,grips:[s.gripLeft,s.gripRight],selected:tf.state.hotbar[tf.state.hotbarIndex]??null,time:tf.state.timeOfDay,poseSpeed:tf.joints('hero').speed,cpuMs:s.ms,upperMotion:s.upperMotionActive,upperMotionChanged:s.upperMotionChanged,upperMotionDelta:s.upperMotionDelta,upperMotionFrames:s.upperMotionFrames,upperMotionWeights:s.upperMotionWeights,rootFit:s.neckRootActive,rootWidth:s.neckRootWidth,originalWidth:s.neckRootOriginalWidth,rootError:s.neckRootError,neckEdge:s.neckEdgeError,taper:s.neckAnatomyStrength,x:p.position.x,z:p.position.z,rebases:s.motionRebases,lastRebase:s.motionLastRebase};
  });
  const waitMode=async(on:boolean)=>expect.poll(async()=>{const s=await read();return [s.upper,s.lower];},{timeout:60000}).toEqual(on?[1,lower?1:0]:[0,0]);
  const check=async()=>{
   await expect.poll(async()=>{const s=await read();return [s.head,s.neck,s.atlas,s.eyes,s.rootFit];},{timeout:60000}).toEqual([1,1,1,1,1]);
   const s=await read();
   if(lower){
    expect([s.vertices,s.triangles,s.bones,s.waist,s.ankle,s.boots]).toEqual([1202,2060,7,38,true,4]);
    expect(s.bootTriangles).toBeGreaterThan(0);
    expect(s.beltTriangles).toBeGreaterThan(0);
    expect(s.names.filter((n:string)=>n==='art-live-fitted-waist-belt')).toHaveLength(1);
    expect(s.dqs).toBe(dqs);
    if(dqs){expect(s.rigid).toBe(true);expect(s.dqsUpdates).toBeGreaterThan(0);expect(s.names).toContain('art-hero-trousers-dqs');}
    else{expect(s.dqsUpdates).toBe(0);expect(s.dqsMs).toBe(0);}
    expect(s.names.filter((n:string)=>n==='art-hero-continuous-trousers')).toHaveLength(1);
    expect(s.names.filter((n:string)=>n==='art-live-leather-boot')).toHaveLength(2);
    expect(s.names.filter((n:string)=>n==='art-live-leather-sole')).toHaveLength(2);
   }else expect(s.names).not.toContain('art-hero-continuous-trousers');
   expect(s.names).toContain('art12-continuous-upper-shirt');
   expect(s.upperMotion).toBe(1);expect(s.upperMotionChanged).toBeGreaterThan(0);expect(s.upperMotionDelta).toBeGreaterThan(0);expect(s.upperMotionWeights.every((x:number)=>Number.isFinite(x)&&x>=0&&x<=1)).toBe(true);
   expect(s.rootFit).toBe(1);expect(s.rootWidth/s.originalWidth).toBeCloseTo(.76,5);expect(s.rootError).toBe('');expect(s.neckEdge).toBeLessThan(1e-5);expect(s.taper).toBeGreaterThanOrEqual(0);expect(s.taper).toBeLessThanOrEqual(1);
  };
  try{
   await page.evaluate(look=>{
    const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;tf.state.heroLook={...tf.state.heroLook,...look};
    tf.state.cameraMode='third';tf.turnHeroAround(false);const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';},100);
   },look);
   await waitMode(true);await expect.poll(async()=>{const s=await read();return [s.head,s.neck,s.atlas,s.eyes];},{timeout:60000}).toEqual([1,1,1,1]);await check();
   await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
   for(const [label,angle,height,dist] of [['front',0,-.46,1.75],['profile',Math.PI/2,-.46,1.75],['rear',Math.PI,-.46,1.75],['boots',Math.PI/4,-.75,.90],['whole',Math.PI/4,-.12,3.1]] as const){
    await page.evaluate(([angle,h,d])=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+angle,at=[p.position.x,p.position.y+h,p.position.z];tf.camAt([at[0]+Math.sin(t)*d,at[1]+.035,at[2]+Math.cos(t)*d],at);},[angle,height,dist]);
    await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+mode+'-'+label+'.png',timeout:60000,scale:'css'});samples.push({label,...await read()});await check();
   }
   if(lower){
    // The already-green isolated contour test explicitly cleared the held axe
    // before sprinting; the joint test previously inherited the starter hotbar.
    // First prove the contact gate, then prove free motion independently.
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.hotbar[tf.state.hotbarIndex]='axe';});
    // LEAD: the left grip exists only while the off-hand lantern is shown (dusk or the seasonal lantern week, which depends on today's date); the axe is the right hand's
    await expect.poll(async()=>(await read()).grips[1],{timeout:45000}).toBe(.34);
    await expect.poll(async()=>(await read()).upperMotionWeights,{timeout:30000}).toEqual([0,0,0,0]);
    samples.push({label:'held-axe-excluded',...await read()});
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.hotbar[tf.state.hotbarIndex]=null;tf.state.timeOfDay=.5;});
    await expect.poll(async()=>(await read()).grips,{timeout:45000}).toEqual([0,0]);
    samples.push({label:'empty-hands-before-run',...await read()});
    const before=await read();
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.camAt(null);tf.command({type:'openPanel',panel:null});tf.goCamp();(document.activeElement as HTMLElement|null)?.blur();});
    await expect.poll(async()=>{const s=await read();return Math.hypot(s.x-before.x,s.z-before.z);},{timeout:45000}).toBeGreaterThan(20);
    await expect.poll(async()=>(await read()).rebases,{timeout:45000}).toBeGreaterThan(before.rebases);
    const rebase=await read();expect(rebase.lastRebase).toMatchObject({speed:0,accel:0,turn:0});
    await check();samples.push({label:'camp-rebase',...rebase});
    await page.keyboard.down('Shift');await page.keyboard.down('KeyW');
    try{
     await expect.poll(async()=>{const s=await read();return ['run','sprint'].includes(s.anim)&&s.pose===s.anim&&s.action==='effort'&&s.lower===1;},{timeout:45000}).toBe(true);
     await expect.poll(async()=>{const s=await read();samples.push({label:'held-run-probe',...s});return s.grips.every((g:number)=>g===0)&&s.upperMotionFrames>0&&s.upperMotionWeights.some((w:number)=>w>.001);},{timeout:45000}).toBe(true);
     await check();samples.push({label:'run',...await read()});await page.screenshot({path:dir+'/'+mode+'-run.png',timeout:60000,scale:'css'});
    }finally{samples.push({label:'before-key-release',...await read()});await page.keyboard.up('KeyW');await page.keyboard.up('Shift');}
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,shoes:'sandals'};});await waitMode(false);
    await expect.poll(async()=>(await read()).dqs,{timeout:45000}).toBe(false);
    await expect.poll(async()=>(await read()).names.includes('art-live-leather-boot'),{timeout:45000}).toBe(false);
    await page.evaluate(look=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,...look};},look);await waitMode(true);await check();
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));await waitMode(false);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));await waitMode(true);await check();samples.push({label:'restored-high',...await read()});
   }
   expect((await read()).errors).toEqual(['','','','','','','']);expect(errors).toEqual([]);
  }finally{writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,samples,errors,final:await read().catch(()=>null)},null,2));await browser.close();}
 });
}
