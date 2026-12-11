import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 repeated compatible and incompatible wardrobe and quality lifecycle',async()=>{
 test.setTimeout(600000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herolower=tailored&herowaist=fitted');
 const dir='test-results/hero-lifecycle';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];const samples:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 const canonical={gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
 const read=()=>page.evaluate(()=>{
  const tf=(window as any).__tf,s=(window as any).__tfHeroArt,r=tf.rigInfo().hero;
  const names=['authored-head','authored-scalp-regional','art-live-neck-bridge','art12-continuous-upper-shirt','art-hero-continuous-trousers','art-live-fitted-waist-belt','art-live-leather-boot','art-live-leather-sole'];
  return {active:[s.authoredActive,s.regionalHairActive,s.neckActive,s.atlasActive,s.eyeOpticsActive,s.upperActive,s.lowerActive],counts:names.map(n=>r.names.filter((v:string)=>v===n).length),meshes:r.meshes,maps:r.maps.slice().sort(),mounts:[s.authoredHeads,s.upperMounts,s.lowerMounts],atlas:s.atlasStatus,look:{...tf.state.heroLook},quality:tf.state.quality,errors:[s.authoredError,s.regionalHairError,s.neckError,s.atlasError,s.eyeError,s.upperError,s.lowerError,s.tailoredError]};
 });
 const look=async(patch:object)=>page.evaluate(patch=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,...patch};},patch);
 const quality=async(q:string)=>page.evaluate(q=>(window as any).__tf.command({type:'setQuality',q}),q);
 const wait=async(want:number[])=>expect.poll(async()=>(await read()).active,{timeout:60000}).toEqual(want);
 const sample=async(label:string)=>{
  const state=await read();expect(state.errors).toEqual(['','','','','','','','']);
  const scene=await page.evaluate(()=>{const s=(window as any).__tf.sceneInfo();return {drawCalls:s.drawCalls,triangles:s.triangles,geometries:s.geometries,textures:s.textures};});
  samples.push({label,state,scene});return state;
 };
 try{
  await page.evaluate(canonical=>{
   const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,...canonical};tf.state.equipment={};tf.state.hotbar[tf.state.hotbarIndex]=null;tf.goCamp();
   tf.state.cameraMode='third';tf.turnHeroAround(false);
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';const p=tf.state.player;const at=[p.position.x,p.position.y+.2,p.position.z];tf.camAt([at[0]+Math.sin(p.yaw+.35)*2.25,at[1]+.1,at[2]+Math.cos(p.yaw+.35)*2.25],at);},100);
  },canonical);
  const all=[1,1,1,1,1,1,1],none=[0,0,0,0,0,0,0];
  await wait(all);await expect.poll(async()=>(await read()).atlas,{timeout:30000}).toBe('ready');
  await page.addStyleTag({content:'#ui-root{visibility:hidden!important}'});
  const first=await sample('canonical-initial');
  expect(first.counts).toEqual([1,1,1,1,1,1,2,2]);
  await page.screenshot({path:dir+'/initial.png',scale:'css',timeout:60000});
  for(let cycle=1;cycle<=3;cycle++){
   await look({top:'tee'});await wait([1,1,1,1,1,0,0]);expect((await sample('tee-'+cycle)).counts.slice(3)).toEqual([0,0,0,0,0]);
   await look({hairStyle:'bun',top:'long'});await wait([0,0,0,0,0,1,1]);expect((await sample('bun-'+cycle)).counts.slice(0,3)).toEqual([0,0,0]);
   await look({hairStyle:'short',skin:2});await wait([1,1,1,0,1,1,1]);expect((await sample('alternate-skin-'+cycle)).atlas).toBe('off');
   await quality('low');await wait(none);expect((await sample('low-'+cycle)).counts).toEqual([0,0,0,0,0,0,0,0]);
   await look(canonical);await quality('high');await wait(all);await expect.poll(async()=>(await read()).atlas,{timeout:30000}).toBe('ready');
   const restored=await sample('restored-'+cycle);
   expect(restored.counts).toEqual(first.counts);expect(restored.meshes).toBe(first.meshes);expect(restored.maps).toEqual(first.maps);
   expect(restored.mounts.every((n:number,i:number)=>n>first.mounts[i])).toBe(true);
  }
  await page.screenshot({path:dir+'/restored.png',scale:'css',timeout:60000});
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({samples,errors,final:await read().catch(()=>null),limitations:'Per-rig mesh and map signatures only; global scene memory counts diagnostic, not leak proof. Does not force camera fade or async network faults; software WebGL. Older verified footwear stack, not full neck/upper motion intake.'},null,2));await browser.close();}
});
