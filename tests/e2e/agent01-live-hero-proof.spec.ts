import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// Live gameplay render, not a separate art lab. No production source changes.
// Software WebGL evidence only. UI is hidden solely for the clean comparison.
const look={gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
const views=[
 ['portrait-front',0,.62,.82],['portrait-profile',Math.PI/2,.62,.82],
 ['portrait-rear',Math.PI,.62,.82],['body-front',0,-.12,3.25],
 ['body-profile',Math.PI/2,-.12,3.25],['body-rear',Math.PI,-.12,3.25],
] as const;
for(const [mode,flags,count] of [['baseline','',0],['combined','&herohead=authored&herooutfit=tailored',1]] as const){
 test('Agent01 clean live proof '+mode,async()=>{
  test.setTimeout(360000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1'+flags);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/agent01-clean-proof';mkdirSync(dir,{recursive:true});
  const receipt:unknown[]=[];
  try{
   await page.evaluate(look=>{
    const tf=(window as any).__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({type:'setQuality',q:'high'});
    tf.command({type:'openPanel',panel:null});
    tf.command({type:'move',x:0,z:0});
    tf.state.batterySaver=false;
    tf.state.heroLook={...tf.state.heroLook,...look};
    tf.state.cameraMode='third';
    tf.turnHeroAround(false);
    const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    setInterval(()=>{
      tf.state.quests.scenes.length=0;
      tf.state.timeOfDay=.5;tf.state.weather='clear';
      tf.state.player.yaw=0;
    },50);
   },look);
   await expect.poll(()=>page.evaluate(()=>{
     const tf=(window as any).__tf;const n:string[]=tf.rigInfo().hero.names;
     return [n.filter(x=>x==='art-authored-hero-head').length,n.filter(x=>x==='hero-connected-outfit-pilot').length];
   }),{timeout:45000}).toEqual([count,count]);
   await expect.poll(()=>page.evaluate(()=> (window as any).__tfHeroArt.mounted),{timeout:45000}).toBeGreaterThan(0);
   await page.waitForTimeout(1800);
   await page.screenshot({path:dir+'/'+mode+'-normal-hud.png',timeout:60000,scale:'css'});
   await page.addStyleTag({content:'#ui-root { visibility:hidden !important; }'});
   await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.getElementById('ui-root')!).visibility)).toBe('hidden');
   // Full viewport is the canvas. Avoid locator stability waits on software GL.
   expect(await page.locator('#game-canvas').count()).toBe(1);
   for(const [label,angle,h,dist] of views){
    const camera=await page.evaluate(([angle,h,dist])=>{
      const tf=(window as any).__tf,p=tf.state.player,theta=p.yaw+angle;
      const at=[p.position.x,p.position.y+h,p.position.z];
      const eye=[at[0]+Math.sin(theta)*dist,at[1]+.025,at[2]+Math.cos(theta)*dist];
      tf.camAt(eye,at);
      return {yaw:p.yaw,eye,at,look:tf.state.heroLook,quality:tf.state.quality,time:tf.state.timeOfDay,weather:tf.state.weather};
    },[angle,h,dist]);
    await page.waitForTimeout(650);
    await page.screenshot({path:dir+'/'+mode+'-'+label+'.png',timeout:60000,scale:'css'});
    const observed=await page.evaluate(()=>{
      const tf=(window as any).__tf;const p=tf.state.player;
      return {yaw:p.yaw,position:{x:p.position.x,y:p.position.y,z:p.position.z},anim:p.anim,joints:tf.joints('hero'),quality:tf.state.quality,time:tf.state.timeOfDay};
    });
    receipt.push({mode,label,camera,observed});
    expect(observed.quality).toBe('high');
    expect(Math.abs(Math.atan2(Math.sin(observed.yaw-camera.yaw),Math.cos(observed.yaw-camera.yaw)))).toBeLessThan(.08);
    expect(Math.hypot(observed.position.x-camera.at[0],observed.position.z-camera.at[2])).toBeLessThan(.15);
   }
   expect(errors).toEqual([]);
  }finally{
   writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,look,flags,errors,views:receipt},null,2));
   await browser.close();
  }
 });
}
