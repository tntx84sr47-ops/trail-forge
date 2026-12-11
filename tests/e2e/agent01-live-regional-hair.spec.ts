import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
for(const regional of [false,true]){
 test('Agent01 regional hair actual live '+regional,async()=>{
  test.setTimeout(360000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored'+(regional?'&herohair=regional':''));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/regional-hair';mkdirSync(dir,{recursive:true});
  const mode=regional?'regional':'baseline';
  const stats=()=>page.evaluate(()=>{const s=(window as any).__tfHeroArt;return {active:s.regionalHairActive,mounts:s.regionalHairMounts,cap:s.regionalCapTriangles,groom:s.regionalGroomTriangles,error:s.regionalHairError};});
  try{
   await page.evaluate(()=>{
    const tf=(window as any).__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});
    tf.state.batterySaver=false;
    tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',height:.5,build:.5};
    tf.state.cameraMode='third';tf.turnHeroAround(false);
    const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';tf.state.player.yaw=0;},50);
   });
   const names=()=>page.evaluate(()=> (window as any).__tf.rigInfo().hero.names as string[]);
   await expect.poll(async()=>(await names()).filter(x=>x==='art-authored-hero-head').length,{timeout:45000}).toBe(1);
   await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(regional?1:0);
   if(regional){
    expect((await stats()).cap).toBeGreaterThan(0);expect((await stats()).groom).toBe(3720);
    expect(await names()).toContain('authored-scalp-regional');expect(await names()).toContain('hero-regional-crop-ribbons');
   }
   await page.addStyleTag({content:'#ui-root { visibility:hidden !important; }'});
   // Full viewport is the canvas; avoid locator actionability/stability waits under software GL.
   expect(await page.locator('#game-canvas').count()).toBe(1);
   for(const [name,angle] of [['front',0],['profile',Math.PI/2],['rear',Math.PI],['three-quarter',Math.PI/4]] as const){
    await page.evaluate(angle=>{const tf=(window as any).__tf,p=tf.state.player,theta=p.yaw+angle,at=[p.position.x,p.position.y+.65,p.position.z];tf.camAt([at[0]+Math.sin(theta)*.84,at[1]+.04,at[2]+Math.cos(theta)*.84],at);},angle);
    await page.waitForTimeout(650);
    await page.screenshot({path:dir+'/'+mode+'-'+name+'.png',timeout:60000,scale:'css'});
   }
   if(regional){
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,hairStyle:'bun'};});
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(0);
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,hairStyle:'short'};});
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(1);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(0);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));
    await expect.poll(async()=>(await stats()).active,{timeout:45000}).toBe(1);
   }
   expect((await stats()).error).toBe('');expect(errors).toEqual([]);
  }finally{
   writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,stats:await stats().catch(()=>null),errors},null,2));
   await browser.close();
  }
 });
}
