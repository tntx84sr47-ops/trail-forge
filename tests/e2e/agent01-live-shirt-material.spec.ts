import {test,expect,chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {APP,SWIFT} from './helpers/touch';
test('Agent01 actual live shirt material attribution',async()=>{
 test.setTimeout(420000);
 const browser=await chromium.launch({headless:true,args:SWIFT});
 const page=await browser.newPage({viewport:{width:956,height:440},hasTouch:true,isMobile:true});
 const dir='test-results/live-shirt-material';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const samples:unknown[]=[];let injected=0;
 await page.route('**/src/main.ts*',async route=>{
  const response=await route.fetch(),body=await response.text(),anchor=/function refreshTfApi\(\)\s*\{/g;
  if([...body.matchAll(anchor)].length!==1){await route.fulfill({response,body});return;}
  injected++;await route.fulfill({response,body:body.replace(anchor,m=>m+'\nwindow.__agent01WaistRoot = () => character.root; window.__agent01Three = THREE;\n')});
 });
 const read=()=>page.evaluate(()=>{
  const tf=(window as any).__tf,s=(window as any).__tfHeroArt,root=(window as any).__agent01WaistRoot(),rows:any[]=[];
  root.traverse((o:any)=>{if(!o.isMesh)return;let visible=true,path:string[]=[];for(let n=o;n;n=n.parent){visible=visible&&n.visible;path.push(n.name||n.type);if(n===root)break;}
   rows.push({id:o.uuid,name:o.name,path:path.reverse().join('/'),visible,layers:o.layers.mask,triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3,material:(Array.isArray(o.material)?o.material:[o.material]).map((m:any)=>({id:m.uuid,color:m.color?.getHexString(),vertexColors:m.vertexColors,roughness:m.roughness,map:!!m.map}))});
  });
  return {position:{...tf.state.player.position},yaw:tf.state.player.yaw,pose:tf.joints('hero').anim,time:tf.state.timeOfDay,gear:{...tf.state.equipment},active:[s.upperActive,s.lowerActive,s.neckRootActive,s.upperMotionActive],rows};
 });
 try{
  await page.goto(APP+'?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroneckroot=fit&heronecktaper=1&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herouppermotion=1&herolower=tailored&herowaist=fitted',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!(window as any).__tf?.goCamp&&typeof (window as any).__agent01WaistRoot==='function',null,{timeout:90000});
  expect(injected).toBe(1);
  await page.evaluate(()=>{
   const tf=(window as any).__tf;const gate=document.getElementById('rotateGate');if(gate)gate.hidden=true;document.getElementById('hud')?.classList.remove('portrait-blocked');document.getElementById('tutSkip')?.click();
   tf.command({type:'setQuality',q:'high'});tf.command({type:'openPanel',panel:null});tf.state.batterySaver=false;
   tf.state.heroLook={...tf.state.heroLook,gender:'male',hairStyle:'short',beard:'none',skin:1,top:'long',bottom:'jeans',shoes:'boots',height:.5,build:.5};
   tf.state.equipment={};tf.state.hotbar[tf.state.hotbarIndex]=null;tf.goCamp();tf.turnHeroAround(false);tf.state.cameraMode='third';
   (window as any).__waistAngle=Math.PI;
   setInterval(()=>{const p=tf.state.player,c=tf.state.companion,j=tf.state.companions.jacqueline;c.carried=false;c.x=p.position.x+16;c.z=p.position.z+16;c.y=tf.game.heightAt(c.x,c.z);j.x=p.position.x-16;j.z=p.position.z-16;j.y=tf.game.heightAt(j.x,j.z);tf.state.timeOfDay=.5;tf.state.weather='clear';tf.state.quests.scenes.length=0;const at=[p.position.x,p.position.y-.15,p.position.z],a=p.yaw+(window as any).__waistAngle;tf.camAt([at[0]+Math.sin(a)*1.4,at[1]+.035,at[2]+Math.cos(a)*1.4],at);},50);
  });
  await expect.poll(async()=>(await read()).active,{timeout:60000}).toEqual([1,1,1,1]);
  await page.addStyleTag({content:'#ui-root{visibility:hidden!important}'});
  const baseline=await read();
  const shirtState=()=>page.evaluate(()=>{
   const mesh=(window as any).__agent01WaistRoot().getObjectByName('art12-continuous-upper-shirt'),m=mesh.material,g=mesh.geometry;
   return {id:mesh.uuid,material:m.uuid,kind:m.type,vertexColors:m.vertexColors,map:m.map?.uuid??null,normalMap:m.normalMap?.uuid??null,roughnessMap:m.roughnessMap?.uuid??null,receiveShadow:mesh.receiveShadow,castShadow:mesh.castShadow,geometry:g.uuid,triangles:g.index.count/3,normalScale:m.normalScale?.toArray()??null};
  });
  const original=await shirtState();expect(original.map).toBeTruthy();expect(original.normalMap).toBeTruthy();expect(original.vertexColors).toBe(true);
  const modes=['original','no-normal','no-roughness','no-albedo','no-vertex-colors','no-receive-shadow','unlit-colored','unlit-texture','normal-display','restored'];
  for(const mode of modes){
   await page.evaluate(mode=>{
    const T=(window as any).__agent01Three,mesh=(window as any).__agent01WaistRoot().getObjectByName('art12-continuous-upper-shirt'),old=mesh.material,shadow=mesh.receiveShadow;
    let next=old;
    if(mode==='unlit-colored'||mode==='unlit-texture')next=new T.MeshBasicMaterial({color:old.color,vertexColors:old.vertexColors,map:mode==='unlit-texture'?old.map:null});
    else if(mode==='normal-display')next=new T.MeshNormalMaterial();
    else if(mode!=='original'&&mode!=='restored'){
     next=old.clone();
     if(mode==='no-normal')next.normalMap=null;
     if(mode==='no-roughness')next.roughnessMap=null;
     if(mode==='no-albedo')next.map=null;
     if(mode==='no-vertex-colors'){next.vertexColors=false;next.color.set('#315d86');}
     if(mode==='no-receive-shadow')mesh.receiveShadow=false;
     next.needsUpdate=true;
    }
    mesh.material=next;
    (window as any).__shirtRestore=()=>{mesh.material=old;mesh.receiveShadow=shadow;if(next!==old)next.dispose();};
   },mode);
   try{
    await page.waitForTimeout(250);
    const before=await read(),material=await shirtState();
    expect(before.position).toEqual(baseline.position);expect(before.gear).toEqual({});expect(before.active).toEqual([1,1,1,1]);
    expect(material.geometry).toBe(original.geometry);expect(material.id).toBe(original.id);
    if(mode==='no-normal')expect(material.normalMap).toBeNull();
    if(mode==='no-roughness')expect(material.roughnessMap).toBeNull();
    if(mode==='no-albedo')expect(material.map).toBeNull();
    if(mode==='no-vertex-colors')expect(material.vertexColors).toBe(false);
    if(mode==='no-receive-shadow')expect(material.receiveShadow).toBe(false);
    if(mode==='unlit-colored'||mode==='unlit-texture')expect(material.kind).toBe('MeshBasicMaterial');
    if(mode==='normal-display')expect(material.kind).toBe('MeshNormalMaterial');
    if(mode==='restored')expect(material).toEqual(original);
    await page.screenshot({path:dir+'/'+mode+'.png',scale:'css',timeout:60000});
    samples.push({mode,material,before,after:await read()});
   }finally{await page.evaluate(()=>(window as any).__shirtRestore?.());}
  }
  expect(await shirtState()).toEqual(original);
  expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({injected,samples,errors,limits:'Dev-only getter in served main. Same live mesh/geometry and location; animation not frozen. Temporary materials restored/disposed, shared maps not disposed. Normal display includes actual skinned surface; no source geometry correction.'},null,2));await browser.close();}
});
