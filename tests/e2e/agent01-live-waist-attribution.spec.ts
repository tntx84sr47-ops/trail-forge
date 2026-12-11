import {test,expect,chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {APP,SWIFT} from './helpers/touch';
test('Agent01 actual live waist layer attribution',async()=>{
 test.setTimeout(420000);
 const browser=await chromium.launch({headless:true,args:SWIFT});
 const page=await browser.newPage({viewport:{width:956,height:440},hasTouch:true,isMobile:true});
 const dir='test-results/live-waist-attribution';mkdirSync(dir,{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const samples:unknown[]=[];let injected=0;
 await page.route('**/src/main.ts*',async route=>{
  const response=await route.fetch(),body=await response.text(),anchor=/function refreshTfApi\(\)\s*\{/g;
  if([...body.matchAll(anchor)].length!==1){await route.fulfill({response,body});return;}
  injected++;await route.fulfill({response,body:body.replace(anchor,m=>m+'\nwindow.__agent01WaistRoot = () => character.root;\n')});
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
  const names=['art12-continuous-upper-shirt','art-hero-continuous-trousers','art-live-fitted-waist-belt'];
  const baseline=await read();const drawable=(r:any)=>r.visible&&!!(r.layers&1);
  for(const name of names)expect(baseline.rows.filter(r=>r.name===name&&drawable(r))).toHaveLength(1);
  for(const [side,angle] of [['rear',Math.PI],['front',0]] as const){
   await page.evaluate(a=>{(window as any).__waistAngle=a;},angle);
   for(const mode of ['all','no-shirt','no-trousers','no-belt','garments-only','other-only','restored']){
    const changed=await page.evaluate(({mode,names})=>{
     const root=(window as any).__agent01WaistRoot(),saved:any[]=[];
     root.traverse((o:any)=>{if(!o.isMesh)return;let visible=true;for(let n=o;n;n=n.parent){visible=visible&&n.visible;if(n===root)break;}if(!visible||!(o.layers.mask&1))return;
      const i=names.indexOf(o.name),hide=mode==='no-shirt'?i===0:mode==='no-trousers'?i===1:mode==='no-belt'?i===2:mode==='garments-only'?i<0:mode==='other-only'?i>=0:false;
      if(hide){saved.push({o,mask:o.layers.mask});o.layers.mask&=~1;}
     });(window as any).__waistRestore=()=>{for(const {o,mask} of saved)o.layers.mask=mask;};
     return saved.map(x=>x.o.uuid);
    },{mode,names});
    try{
     await page.waitForTimeout(250);const before=await read();expect(before.position).toEqual(baseline.position);expect(before.gear).toEqual({});expect(before.active).toEqual([1,1,1,1]);
     for(const id of changed){const r=before.rows.find(x=>x.id===id);expect(r).toBeTruthy();expect(r!.layers&1).toBe(0);}
     await page.screenshot({path:dir+'/'+side+'-'+mode+'.png',scale:'css',timeout:60000});samples.push({side,mode,changed,before,after:await read()});
    }finally{await page.evaluate(()=>(window as any).__waistRestore?.());}
   }
  }
  const final=await read();expect(final.rows.map(x=>[x.id,x.layers])).toEqual(baseline.rows.map(x=>[x.id,x.layers]));expect(errors).toEqual([]);
 }finally{writeFileSync(dir+'/receipt.json',JSON.stringify({injected,samples,errors,limits:'Dev-only root getter in served main. Layer masking restored every capture. No production edits; animation not frozen. Attribution requires image inspection.'},null,2));await browser.close();}
});
