import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
for(const optics of [false,true]){
 test('Agent01 eye optics live '+optics,async()=>{
  test.setTimeout(360000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heromotion=1'+(optics?'&heroeyes=optics':''));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/live-eye-optics';mkdirSync(dir,{recursive:true});const mode=optics?'optics':'baseline';const samples:unknown[]=[];
  const read=()=>page.evaluate(()=>{const tf=(window as any).__tf,s=(window as any).__tfHeroArt;return {head:s.authoredActive,active:s.eyeOpticsActive,vertices:s.eyeVertices,triangles:s.eyeTriangles,lashes:s.eyeLashTriangles,frames:s.eyeFrames,error:s.eyeError,targetError:s.eyeTargetError,names:tf.rigInfo().hero.names};});
  try{
   await page.evaluate(()=>{
    const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
    tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',height:.5,build:.5,skin:1,top:'long',bottom:'jeans',shoes:'boots'};
    tf.state.cameraMode='third';tf.turnHeroAround(false);const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';tf.state.player.yaw=0;},100);
   });
   await expect.poll(async()=>(await read()).head,{timeout:60000}).toBe(1);
   await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(optics?1:0);
   const check=async()=>{
    const s=await read();expect(s.vertices).toBe(96);expect(s.triangles).toBe(172);expect(s.lashes).toBeGreaterThan(0);expect(s.frames).toBeGreaterThan(0);expect(s.targetError).toBeLessThan(1e-6);expect(s.names.filter((n:string)=>n==='hero-live-eye-pivot')).toHaveLength(2);expect(s.names).toContain('hero-authored-lashes');
   };
   if(optics){await expect.poll(async()=>(await read()).frames,{timeout:45000}).toBeGreaterThan(1);await check();}
   await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
   for(const [label,angle] of [['front',0],['three-quarter',Math.PI/4],['profile',Math.PI/2]] as const){
    await page.evaluate(angle=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+angle,at=[p.position.x,p.position.y+.65,p.position.z];tf.camAt([at[0]+Math.sin(t)*.7,at[1]+.04,at[2]+Math.cos(t)*.7],at);},angle);
    await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+mode+'-'+label+'.png',timeout:60000,scale:'css'});samples.push({label,...await read()});if(optics)await check();
   }
   if(optics){
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));await expect.poll(async()=>(await read()).active,{timeout:45000}).toBe(0);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));await expect.poll(async()=>(await read()).active,{timeout:60000}).toBe(1);
    await expect.poll(async()=>(await read()).frames,{timeout:45000}).toBeGreaterThan(1);await check();
   }
   expect((await read()).error).toBe('');expect(errors).toEqual([]);
  }finally{writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,samples,errors,final:await read().catch(()=>null)},null,2));await browser.close();}
 });
}
