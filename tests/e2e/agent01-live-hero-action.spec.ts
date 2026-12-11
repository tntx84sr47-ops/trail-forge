import {test,expect} from '@playwright/test';
import {launch,touch} from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 live action: independent prop curl and exertion signal',async()=>{
 test.setTimeout(240000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herooutfit=tailored&heromotion=1');
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;
   document.getElementById('tutSkip')?.click();
   tf.command({type:'setQuality',q:'high'});
   tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',height:.5,build:.5,top:'long',bottom:'jeans',shoes:'boots'};
   tf.state.cameraMode='third';
   const p=tf.state.player.position;p.x=40;p.z=40;p.y=tf.game.heightAt(40,40)+1;
   (window as any).__reviewTime=.5;
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=(window as any).__reviewTime;},100);
  });
  const stats=()=>page.evaluate(()=>{const s=(window as any).__tfHeroArt;return {mode:s.actionMode,left:s.gripLeft,right:s.gripRight,frames:s.actionFrames};});
  await expect.poll(async()=>(await stats()).frames,{timeout:45000}).toBeGreaterThan(0);
  const props=(tool:string|null,time:number)=>page.evaluate(([tool,time])=>{
   const tf=(window as any).__tf;
   tf.state.hotbar[tf.state.hotbarIndex]=tool;
   (window as any).__reviewTime=time;
  },[tool,time]);
  const grips=()=>stats().then(s=>[s.left>0,s.right>0]);
  await props(null,.5);await expect.poll(grips,{timeout:30000}).toEqual([false,false]);
  await props('axe',.5);await expect.poll(grips,{timeout:30000}).toEqual([false,true]);
  await page.screenshot({path:'test-results/agent01-action-right-prop.png'});
  await props(null,.95);await expect.poll(grips,{timeout:30000}).toEqual([true,false]);
  await page.screenshot({path:'test-results/agent01-action-left-prop.png'});
  await props('axe',.95);await expect.poll(grips,{timeout:30000}).toEqual([true,true]);
  await props(null,.5);await expect.poll(grips,{timeout:30000}).toEqual([false,false]);
  // DesktopInput.sample() -> ActionRouter.update() replaces deskState before
  // simulation. Drive the same held-key path as lead-pc-input, not __tf.move.
  await page.evaluate(()=>{
   const tf=(window as any).__tf;
   tf.command({type:'openPanel',panel:null});
   tf.goCamp();
   (document.activeElement as HTMLElement|null)?.blur();
  });
  const motion=()=>page.evaluate(()=>{
   const tf=(window as any).__tf,p=tf.state.player,j=tf.joints('hero');
   return {x:p.position.x,z:p.position.z,anim:p.anim,pose:j.anim,velocity:j.speed,
     mode:(window as any).__tfHeroArt.actionMode,panel:tf.state.panel,
     sprinting:p.sprinting,grounded:p.grounded,inWater:p.inWater,stamina:tf.state.vitals.stamina,
     input:document.documentElement.dataset.input};
  });
  await expect.poll(async()=>(await motion()).panel,{timeout:15000}).toBeNull();
  const origin=await motion();
  await page.keyboard.down('Shift');
  await page.keyboard.down('KeyW');
  try{
   await expect.poll(async()=>(await motion()).input,{timeout:15000}).toBe('kbm');
   await expect.poll(async()=>{const s=await motion();return Math.hypot(s.x-origin.x,s.z-origin.z);},{timeout:30000}).toBeGreaterThan(.5);
   // Report sim, pose and art as independent stages in CI, with full failure state.
   await expect.poll(async()=>{
    const s=await motion();
    return {sim:['run','sprint'].includes(s.anim),pose:s.pose===s.anim,art:s.mode==='effort'};
   },{timeout:30000}).toEqual({sim:true,pose:true,art:true});
   await page.screenshot({path:'test-results/agent01-action-run.png'});
  }catch(error){
   console.error('AGENT01_MOTION_FAILURE',JSON.stringify({origin,last:await motion()}));
   throw error;
  }finally{
   await page.keyboard.up('KeyW');
   await page.keyboard.up('Shift');
  }
  await expect.poll(async()=>(await motion()).anim,{timeout:30000}).toBe('idle');
  await expect.poll(async()=>(await stats()).mode,{timeout:30000}).toBe('quiet');
  expect(errors).toEqual([]);
 }finally{await browser.close();}
});

test('Agent01 real touch: walk, sprint, release and cancellation keep sim/pose/face aligned',async()=>{
 test.setTimeout(360000);
 const {browser,page,cdp}=await launch({width:956,height:440},'?jac=0&gpu=1&herohead=authored&herooutfit=tailored&heromotion=1');
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.evaluate(()=>{
   const tf=(window as any).__tf;
   document.getElementById('tutSkip')?.click();
   tf.command({type:'openPanel',panel:null});
   tf.command({type:'setQuality',q:'high'});
   tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',height:.5,build:.5,top:'long',bottom:'jeans',shoes:'boots'};
   tf.state.cameraMode='third';
   tf.state.hotbar[tf.state.hotbarIndex]=null;
   tf.goCamp();
   setInterval(()=>{tf.state.quests.scenes.length=0;tf.state.timeOfDay=.5;},100);
  });
  const sample=()=>page.evaluate(()=>{
   const tf=(window as any).__tf,p=tf.state.player,j=tf.joints('hero'),a=(window as any).__tfHeroArt;
   return {x:p.position.x,z:p.position.z,anim:p.anim,pose:j.anim,speed:j.speed,mode:a.actionMode,frames:a.actionFrames,
     panel:tf.state.panel,input:document.documentElement.dataset.input,sprint:p.sprinting,
     left:a.gripLeft,right:a.gripRight,grounded:p.grounded,water:p.inWater};
  });
  await expect.poll(async()=>(await sample()).frames,{timeout:45000}).toBeGreaterThan(0);
  await expect.poll(async()=>(await sample()).panel,{timeout:15000}).toBeNull();
  // Wait for stable post-creator state and the optional head, not just the first rendered frame.
  await expect.poll(async()=>page.evaluate(()=> (window as any).__tfHeroArt.authoredActive),{timeout:60000}).toBe(1);
  await page.evaluate(()=>{
   const zone=document.getElementById('stickZone')!;
   const events:unknown[]=[];
   (window as any).__agent01PointerTrace=events;
   (window as any).__agent01StickZone=zone;
   // Observe the entire document in capture phase: the previous trace on the
   // zone alone was empty, so it could not distinguish a wrong target, a
   // replaced HUD node, or missing browser delivery.
   for(const type of ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture']){
    document.addEventListener(type,e=>{
     const p=e as PointerEvent, t=(e as TouchEvent).changedTouches?.[0];
     const current=document.getElementById('stickZone')!;
     const target=e.target as Element|null;
     events.push({type,x:t?.clientX??p.clientX,y:t?.clientY??p.clientY,id:p.pointerId,pointer:p.pointerType,
      target:target?.id||target?.tagName,zone:target===current||!!(target&&current.contains(target)),
      captured:Number.isInteger(p.pointerId)&&current.hasPointerCapture(p.pointerId),
      trusted:e.isTrusted,panel:(window as any).__tf.state.panel});
     if(events.length>80)events.shift();
    },{capture:true,passive:true});
   }
  });
  const trace=()=>page.evaluate(()=>({events:(window as any).__agent01PointerTrace,stickHidden:document.getElementById('stick')?.hidden,
   knob:document.getElementById('knob')?.style.transform,viewport:[innerWidth,innerHeight],
   visualViewport:[visualViewport?.width,visualViewport?.height,visualViewport?.scale,visualViewport?.offsetLeft,visualViewport?.offsetTop],
   sameZone:(window as any).__agent01StickZone===document.getElementById('stickZone')}));
  const stickOpen=()=>expect.poll(async()=> (await trace()).stickHidden,{timeout:30000}).toBe(false);
  const deflect=async(distance:number)=>{
   // Multiple incremental native touch moves, as the existing fingerWalk helper uses.
   for(let i=1;i<=5;i++)await touch(cdp,'touchMove',[{...finger,y:finger.y-distance*i/5}]);
  };
  // The floating stick covers the left 40%, but intentional clickable HUD
  // overlays (chat peek etc.) sit above it. Pick a real free thumb location,
  // not the previous fixed point (134,286), which the live chat dock captured.
  const probe=()=>page.evaluate(()=>{
   const z=document.getElementById('stickZone')!,r=z.getBoundingClientRect();
   const points=[];
   for(const fy of [.82,.72,.62,.52])for(const fx of [.78,.65,.48,.35,.23]){
    const x=Math.round(r.left+r.width*fx),y=Math.round(r.top+r.height*fy);
    const hit=document.elementFromPoint(x,y);
    points.push({x,y,free:hit===z||!!(hit&&z.contains(hit)),hit:hit?.id||hit?.tagName});
   }
   const chat=document.getElementById('tf-chat-dock'),b=chat?.getBoundingClientRect();
   return {points,chat: b?{left:b.left,top:b.top,right:b.right,bottom:b.bottom,hidden:chat?.hidden}:null};
  });
  let finger={x:0,y:0,id:7};
  await expect.poll(async()=>{
   const a=await probe();
   const candidate=a.points.find(p=>p.free);
   if(!candidate)return false;
   finger={x:candidate.x,y:candidate.y,id:7};
   // Recheck after live HUD updates. No styles/overlays are disabled.
   await page.waitForTimeout(500);
   return page.evaluate(({x,y})=>{
    const z=document.getElementById('stickZone')!,hit=document.elementFromPoint(x,y);
    return hit===z||!!(hit&&z.contains(hit));
   },finger);
  },{timeout:30000}).toBe(true);
  console.log('AGENT01_TOUCH_TARGET',JSON.stringify({finger,probe:await probe()}));
  const align=(anim:string,mode:string)=>expect.poll(async()=>{
   const s=await sample();return {anim:s.anim,pose:s.pose,mode:s.mode};
  },{timeout:30000}).toEqual({anim,pose:anim,mode});
  const before=await sample();
  try{
   await touch(cdp,'touchStart',[finger]);
   await stickOpen();
   // 38 / 60 radius: quadratic response below the sprint threshold.
   await deflect(38);
   await expect.poll(async()=>{const p=await sample();return Math.hypot(p.x-before.x,p.z-before.z);},{timeout:30000}).toBeGreaterThan(.25);
   await align('walk','quiet');
   await page.screenshot({path:'test-results/agent01-touch-walk.png'});
   // One full deflection: sprint through the real HUD, not an injected command.
   await deflect(65);
   await expect.poll(async()=>{
    const s=await sample();return {running:['run','sprint'].includes(s.anim),same:s.pose===s.anim,effort:s.mode==='effort',sprint:s.sprint};
   },{timeout:30000}).toEqual({running:true,same:true,effort:true,sprint:true});
   await page.screenshot({path:'test-results/agent01-touch-sprint.png'});
  }catch(error){console.error('AGENT01_TOUCH_FAILURE',JSON.stringify({before,finger,last:await sample(),trace:await trace()}));throw error;}
  finally{await touch(cdp,'touchEnd',[]);}
  await align('idle','quiet');
  // A new real finger, then OS-style cancellation, must clear movement as well.
  // First gesture was proven to walk and sprint; keep an explicit receipt
  // even if the independent second gesture later fails.
  console.log('AGENT01_TOUCH_FIRST_PASS',JSON.stringify({after:await sample(),trace:await trace()}));
  await expect.poll(async()=> (await trace()).stickHidden,{timeout:30000}).toBe(true);
  // A world-space quest pin moved over the prior second point between
  // hit-test and native touch delivery. Prefer the far edge of the stick.
  // Retry ONLY a proven non-stick hit, cancelling it without clicking it.
  // If the native event reaches the stick but it fails to open, fail normally.
  const misses:unknown[]=[];
  let started=false;
  try{
   for(let attempt=0;attempt<4&&!started;attempt++){
    const a=await probe();
    const candidates=a.points.filter(p=>p.free).sort((a,b)=>a.x-b.x||b.y-a.y);
    const fresh=candidates.find(p=>!misses.some((m:any)=>m.x===p.x&&m.y===p.y));
    expect(fresh,'unobstructed thumb point').toBeDefined();
    finger={x:fresh!.x,y:fresh!.y,id:8+attempt};
    await page.evaluate(()=>{(window as any).__agent01PointerTrace.length=0;});
    await touch(cdp,'touchStart',[finger]);
    await expect.poll(async()=> (await trace()).events.some((e:any)=>e.type==='pointerdown'),{timeout:30000}).toBe(true);
    const t=await trace();
    const hit=t.events.find((e:any)=>e.type==='pointerdown');
    expect(hit.trusted).toBe(true);
    expect(hit.pointer).toBe('touch');
    if(!hit.zone){
     misses.push({x:finger.x,y:finger.y,target:hit.target});
     await touch(cdp,'touchCancel',[]);
     await expect.poll(async()=> (await sample()).panel,{timeout:15000}).toBeNull();
     continue;
    }
    started=true;
    await stickOpen();
   }
   console.log('AGENT01_TOUCH_SECOND_TARGET',JSON.stringify({finger,misses,started,trace:await trace()}));
   expect(started,'native second touch must reach the stick').toBe(true);
   await deflect(38);
   await align('walk','quiet');
  }catch(error){
   console.error('AGENT01_TOUCH_SECOND_FAILURE',JSON.stringify({finger,last:await sample(),trace:await trace(),probe:await probe()}));
   throw error;
  }finally{await touch(cdp,'touchCancel',[]);}
  await align('idle','quiet');
  const stopped=await sample();
  await page.waitForTimeout(500);
  const end=await sample();
  expect(Math.hypot(end.x-stopped.x,end.z-stopped.z)).toBeLessThan(.1);
  expect(end.input).toBe('touch');
  expect([end.left,end.right]).toEqual([0,0]);
  expect(errors).toEqual([]);
 }finally{await browser.close();}
});
