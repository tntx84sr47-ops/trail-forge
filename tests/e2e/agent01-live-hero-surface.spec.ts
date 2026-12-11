import {test,expect} from '@playwright/test';
import {launch} from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// Actual rig material assignment, not a claim of physical GPU/Metal quality.
for(const enabled of [false,true]){
 test('Agent01 exposed skin material '+(enabled?'candidate':'baseline'),async()=>{
  test.setTimeout(240000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1'+(enabled?'&herosurface=1':''));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.evaluate(()=>{
    const tf=(window as any).__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({type:'setQuality',q:'high'});
    tf.state.batterySaver=false;
    tf.state.heroLook={...tf.state.heroLook,gender:'male',top:'tee',bottom:'shorts',shoes:'boots',skin:2};
    tf.state.cameraMode='third';
    const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    tf.state.player.yaw=0;
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';},100);
   });
   const maps=()=>page.evaluate(()=>{
    const names:string[]=(window as any).__tf.rigInfo().hero.maps;
    return [names.filter(x=>x==='art-hero-weighted-arm').length,names.filter(x=>x==='art-hero-weighted-leg').length];
   });
   const check=(arms:number,legs:number)=>expect.poll(maps,{timeout:45000}).toEqual([arms,legs]);
   await check(enabled?4:2,enabled?4:2);
   for(const [label,dx,dz] of [['front',0,1],['side',1,0]] as const){
    await page.evaluate(([dx,dz])=>{const tf=(window as any).__tf,p=tf.state.player.position;tf.camAt([p.x+dx*2.6,p.y+.1,p.z+dz*2.6],[p.x,p.y-.1,p.z]);},[dx,dz]);
    await page.waitForTimeout(600);
    await page.screenshot({path:'test-results/agent01-surface-'+(enabled?'candidate':'baseline')+'-'+label+'.png'});
   }
   await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,top:'long',bottom:'jeans'};});
   await check(2,2);
   await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,top:'vest',bottom:'shorts'};});
   await check(enabled?4:2,enabled?4:2);
   await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));
   await check(0,0);
   await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));
   await check(enabled?4:2,enabled?4:2);
   if(enabled)expect(await page.evaluate(()=> (window as any).__tfHeroArt.surfaceError)).toBe('');
   expect(errors).toEqual([]);
  }finally{await browser.close();}
 });
}
