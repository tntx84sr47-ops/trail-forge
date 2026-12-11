import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
const flags='&herohead=authored&herooutfit=tailored&heromotion=1&herosurface=1&herohair=regional&heroneck=bridge';
const look={gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
for(const [mode,query,enabled] of [['default','',false],['combined',flags,true],['disabled',flags+'&heroart=0',false]] as const){
 test('Agent01 unified live rig '+mode,async()=>{
  test.setTimeout(420000);
  const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1'+query);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const dir='test-results/combined-hero';mkdirSync(dir,{recursive:true});
  const samples:unknown[]=[];
  const read=()=>page.evaluate(()=>{
   const tf=(window as any).__tf,s=(window as any).__tfHeroArt,p=tf.state.player,rig=tf.rigInfo().hero;
   return {head:s.authoredActive,hair:s.regionalHairActive,neck:s.neckActive,outfit:s.tailoredActive,skin:rig.maps.filter((x:string)=>x==='art-hero-weighted-arm'||x==='art-hero-weighted-leg').length,
    grip:[s.gripLeft>0,s.gripRight>0],mode:s.actionMode,frames:s.actionFrames,anim:p.anim,pose:tf.joints('hero').anim,
    neckError:s.neckEdgeError,neckTris:s.neckTriangles,neckMs:s.neckMs,artMs:s.ms,hairTris:s.regionalGroomTriangles,
    errors:[s.authoredError,s.tailoredError,s.regionalHairError,s.neckError,s.surfaceError],quality:tf.state.quality,names:rig.names};
  });
  const match=async(expected:number[])=>expect.poll(async()=>{const s=await read();return [s.head,s.hair,s.neck,s.outfit,s.skin];},{timeout:60000}).toEqual(expected);
  const setLook=async(patch:object)=>page.evaluate(patch=>{const tf=(window as any).__tf;tf.state.heroLook={...tf.state.heroLook,...patch};},patch);
  try{
   await page.evaluate(look=>{
    const tf=(window as any).__tf;
    document.getElementById('tutSkip')?.click();tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
    tf.state.heroLook={...tf.state.heroLook,...look};tf.state.cameraMode='third';tf.turnHeroAround(false);
    const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
    for(const h of tf.state.horses){h.x=90;h.z=90;}
    (window as any).__reviewTime=.5;
    setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=(window as any).__reviewTime;tf.state.weather='clear';},100);
   },look);
   await expect.poll(async()=>(await read()).quality,{timeout:45000}).toBe('high');
   // The material-map count describes actual attached meshes, including hidden fallback meshes.
   const expected=enabled?[1,1,1,1,4]:mode==='disabled'?[0,0,0,0,0]:[0,0,0,0,4];
   await match(expected);
   if(enabled){const s=await read();expect(s.neckTris).toBe(736);expect(s.neckError).toBeLessThan(1e-5);expect(s.hairTris).toBe(3720);}
   await page.addStyleTag({content:'#ui-root {visibility:hidden !important;}'});
   for(const [name,angle,h,d] of [['portrait',0,.62,.84],['profile',Math.PI/2,.62,.84],['body',0,-.12,3.1]] as const){
    await page.evaluate(([angle,h,d])=>{const tf=(window as any).__tf,p=tf.state.player,t=p.yaw+angle,at=[p.position.x,p.position.y+h,p.position.z];tf.camAt([at[0]+Math.sin(t)*d,at[1]+.03,at[2]+Math.cos(t)*d],at);},[angle,h,d]);
    await page.waitForTimeout(650);await page.screenshot({path:dir+'/'+mode+'-'+name+'.png',timeout:60000,scale:'css'});samples.push({stage:name,...await read()});
   }
   if(enabled){
    await setLook({top:'tee',bottom:'shorts'});await match([1,1,1,0,8]);samples.push({stage:'short-sleeves',...await read()});
    await page.screenshot({path:dir+'/combined-exposed-skin.png',timeout:60000,scale:'css'});
    await setLook({hairStyle:'bun'});await match([0,0,0,0,8]);
    await setLook(look);await match(expected);
    const props=(tool:string|null,time:number)=>page.evaluate(([tool,time])=>{const tf=(window as any).__tf;tf.state.hotbar[tf.state.hotbarIndex]=tool;(window as any).__reviewTime=time;},[tool,time]);
    for(const [tool,time,grip] of [[null,.5,[false,false]],['axe',.5,[false,true]],[null,.95,[true,false]],['axe',.95,[true,true]],[null,.5,[false,false]]] as const){
     await props(tool,time);await expect.poll(async()=>(await read()).grip,{timeout:30000}).toEqual(grip);
    }
    await page.evaluate(()=>{const tf=(window as any).__tf;tf.camAt(null);tf.command({type:'openPanel',panel:null});tf.goCamp();(document.activeElement as HTMLElement|null)?.blur();});
    await page.keyboard.down('Shift');await page.keyboard.down('KeyW');
    try{
     await expect.poll(async()=>{const s=await read();return ['run','sprint'].includes(s.anim)&&s.pose===s.anim&&s.mode==='effort'&&s.neck===1&&s.neckError<1e-5;},{timeout:45000}).toBe(true);
     samples.push({stage:'run',...await read()});await page.screenshot({path:dir+'/combined-run.png',timeout:60000,scale:'css'});
    }finally{await page.keyboard.up('KeyW');await page.keyboard.up('Shift');}
    await expect.poll(async()=>(await read()).mode,{timeout:30000}).toBe('quiet');
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'low'}));await match([0,0,0,0,0]);
    await page.evaluate(()=> (window as any).__tf.command({type:'setQuality',q:'high'}));await match(expected);
    samples.push({stage:'restored-high',...await read()});
   }
   expect((await read()).errors).toEqual(['','','','','']);expect(errors).toEqual([]);
  }finally{
   writeFileSync(dir+'/'+mode+'-receipt.json',JSON.stringify({mode,samples,errors,final:await read().catch(()=>null)},null,2));await browser.close();
  }
 });
}
