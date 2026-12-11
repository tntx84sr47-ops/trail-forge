import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
for(const candidate of [false,true]){
 test('Agent01 neck seam live '+candidate,async()=>{
  test.setTimeout(360000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herooutfit=tailored'+(candidate?'&heroneck=bridge':''));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/live-neck';mkdirSync(dir,{recursive:true});const mode=candidate?'bridge':'baseline';
  const stats=()=>page.evaluate(()=>{const s=(window as any).__tfHeroArt;return {active:s.neckActive,updates:s.neckUpdates,triangles:s.neckTriangles,edge:s.neckEdgeError,ms:s.neckMs,fallbacks:s.neckFallbacks,error:s.neckError};});
  const samples:unknown[]=[];
  try{
   await page.evaluate(()=>{
    const tf=(window as any).__tf;
    document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});
    tf.state.batterySaver=false;tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5,skin:1};
    tf.state.cameraMode='third';tf.turnHeroAround(false);
    const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';tf.state.player.yaw=0;},50);
   });
   await expect.poll(()=>page.evaluate(()=>{const n:string[]=(window as any).__tf.rigInfo().hero.names;return [n.filter(x=>x==='art-authored-hero-head').length,n.filter(x=>x==='hero-connected-outfit-pilot').length];}),{timeout:45000}).toEqual([1,1]);
   await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(candidate?1:0);
   if(candidate){expect((await stats()).triangles).toBe(736);expect((await stats()).edge).toBeLessThan(1e-5);}
   await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});expect(await page.locator('#game-canvas').count()).toBe(1);
   for(const [label,angle] of [['front',0],['profile',Math.PI/2],['rear',Math.PI],['three-quarter',Math.PI/4]] as const){
    await page.evaluate(angle=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+angle,at=[p.position.x,p.position.y+.48,p.position.z];tf.camAt([at[0]+Math.sin(t)*1.0,at[1]+.035,at[2]+Math.cos(t)*1.0],at);},angle);
    await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+mode+'-'+label+'.png',timeout:60000,scale:'css'});
    const st=await stats();samples.push({label,...st});
    if(candidate){expect(st.active).toBe(1);expect(st.edge).toBeLessThan(1e-5);}
   }
   if(candidate){
    expect((await stats()).updates).toBeGreaterThan(1);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(0);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(1);
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,hairStyle:'bun'};});
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(0);
   }
   expect((await stats()).error).toBe('');expect(errors).toEqual([]);
  }finally{
   writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,samples,errors,stats:await stats().catch(()=>null)},null,2));await browser.close();
  }
 });
}
