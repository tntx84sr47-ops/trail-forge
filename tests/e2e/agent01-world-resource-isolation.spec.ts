import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
// Evidence-only: keep the real world and ordinary game quality path, isolate
// time-dependent growth, quality rebuilds, and hero appearance rebuilds.
for(const mode of ['idle-control','quality-only','appearance-only'] as const)test('Agent01 world resource attribution with new hero disabled: '+mode,async()=>{
 test.setTimeout(480000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&heroart=0');
 const dir='test-results/world-resource-isolation';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const samples:any[]=[];
 const read=()=>page.evaluate(()=>{
  const tf=(window as any).__tf,s=tf.sceneInfo(),r=tf.rigInfo().hero,p=tf.state.player;
  return {quality:tf.state.quality,map:s.mapId,position:{...p.position},time:tf.state.timeOfDay,look:{...tf.state.heroLook},gear:{...tf.state.equipment},heroMeshes:r.meshes,heroMaps:r.maps.slice().sort(),heroArt:(window as any).__tfHeroArt?.authoredActive??0,geometries:s.geometries,textures:s.textures,drawCalls:s.drawCalls,triangles:s.triangles,groundCover:s.groundCover,exposure:s.exposure};
 });
 const quality=async(q:string)=>{await page.evaluate(q=>(window as any).__tf.command({type:'setQuality',q}),q);await expect.poll(async()=>(await read()).quality,{timeout:30000}).toBe(q);};
 const snap=async(label:string)=>{
  await page.waitForTimeout(1200);
  const states=[];for(let i=0;i<3;i++){const s=await read();expect(s.heroArt).toBe(0);expect(Number.isFinite(s.geometries)&&Number.isFinite(s.textures)).toBe(true);states.push(s);await page.waitForTimeout(300);}
  samples.push({label,states});return states[2];
 };
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
   tf.state.equipment={};tf.state.hotbar[tf.state.hotbarIndex]=null;tf.goCamp();tf.turnHeroAround(false);tf.state.cameraMode='third';
   setInterval(()=>{tf.state.timeOfDay=.5;tf.state.weather='clear';tf.state.quests.scenes.length=0;const p=tf.state.player,at=[p.position.x,p.position.y+.1,p.position.z],a=p.yaw+.35;tf.camAt([at[0]+Math.sin(a)*2.8,at[1]+.2,at[2]+Math.cos(a)*2.8],at);},100);
  });
  await quality('high');await page.waitForTimeout(3000);const first=await snap('initial-high');
  for(let i=1;i<=4;i++){
   if(mode==='quality-only')await quality('low');
   if(mode==='appearance-only')await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,top:'tee'};});
   await snap('intermediate-'+i);
   if(mode==='quality-only')await quality('high');
   if(mode==='appearance-only')await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,top:'long'};});
   const s=await snap('restored-'+i);
   expect(s.quality).toBe('high');expect(s.look).toEqual(first.look);expect(s.gear).toEqual(first.gear);expect(s.map).toEqual(first.map);expect(s.heroMeshes).toBe(first.heroMeshes);
  }
  await page.screenshot({path:dir+'/'+mode+'.png',scale:'css',timeout:60000});
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/'+mode+'.json',JSON.stringify({mode,samples,errors,limits:'Actual game with heroart=0; scene-wide renderer counts, asynchronous streaming and caches may vary; no leak claim from counts alone. Matched camera and fixed daytime, same map and restored look, no source changes.'},null,2));await browser.close();}
});
