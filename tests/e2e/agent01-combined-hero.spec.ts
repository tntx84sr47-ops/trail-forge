import {test,expect} from '@playwright/test';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 combined candidate: scalp, face, outfit, grip, skin and tier lifecycle',async()=>{
 test.setTimeout(360000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&heroart=1&herohead=authored&herohair=regional&herooutfit=tailored&heromotion=1&herosurface=1');
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;
   document.getElementById('tutSkip')?.click();
   tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
   tf.state.cameraMode='third';tf.turnHeroAround(false);
   const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
   tf.state.hotbar[tf.state.hotbarIndex]=null;
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;tf.state.weather='clear';},100);
  });
  const state=()=>page.evaluate(()=>{
   const s=(window as any).__tfHeroArt;
   return {head:s.authoredActive,hair:s.regionalHairActive,outfit:s.tailoredActive,skin:s.surfaceMeshes,
    grip:s.gripRight,frames:s.actionFrames,errors:[s.authoredError,s.regionalHairError,s.tailoredError,s.surfaceError]};
  });
  const combo=(head:number,hair:number,outfit:number,skin:number)=>expect.poll(async()=>{
   const s=await state();return [s.head,s.hair,s.outfit,s.skin];
  },{timeout:60000}).toEqual([head,hair,outfit,skin]);
  await combo(1,1,1,0);
  await page.addStyleTag({content:'#ui-root{visibility:hidden!important}'});
  const capture=async(name:string,dist:number,y:number)=>{
   await page.evaluate(([dist,y])=>{const tf=(window as any).__tf,p=tf.state.player.position;tf.camAt([p.x,p.y+y+.04,p.z+dist],[p.x,p.y+y,p.z]);},[dist,y]);
   await page.waitForTimeout(650);
   await page.screenshot({path:'test-results/agent01-combined-'+name+'.png',timeout:60000});
  };
  await capture('long-face',1.05,.58);await capture('long-body',3.1,-.12);
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.hotbar[tf.state.hotbarIndex]='axe';});
  await expect.poll(async()=>(await state()).grip,{timeout:30000}).toBeGreaterThan(0);
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.hotbar[tf.state.hotbarIndex]=null;tf.state.heroLook={...tf.state.heroLook,top:'tee',bottom:'shorts'};});
  await combo(1,1,0,4);
  await expect.poll(async()=>(await state()).grip,{timeout:30000}).toBe(0);
  await capture('short-body',3.1,-.12);
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,hairStyle:'bun'};});
  await combo(0,0,0,4);
  await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));
  await combo(0,0,0,0);
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,hairStyle:'short',top:'long',bottom:'jeans'};tf.command({type:'setQuality',q:'high'});});
  await combo(1,1,1,0);
  expect((await state()).errors).toEqual(['','','','']);expect(errors).toEqual([]);
 }finally{await browser.close();}
});
