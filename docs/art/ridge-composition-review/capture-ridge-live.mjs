// Review only. Captures the existing game, not the offline glTF. No production edits.
import { chromium } from 'playwright';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const pins=[
 {id:'ridge_gate',x:-465,z:-340,tx:-585,tz:-415},
 {id:'ridge',x:-585,z:-415,tx:-720,tz:-640},
 {id:'summit_turn',x:-665,z:-510,tx:-310,tz:-225},
 {id:'switchback_view',x:-665,z:-540,tx:-310,tz:-225},
 {id:'summit',x:-720,z:-640,tx:180,tz:-120},
];
function settings(env){
 if(env.TF_RIDGE_CAPTURE!=='1')throw Error('Explicit opt-in required');
 const sha=env.TF_EXPECT_BUILD??'',app=env.TF_APP??'http://127.0.0.1:4851/';
 if(!/^[0-9a-f]{40}$/.test(sha))throw Error('Full build SHA required');
 if(!/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:[0-9]{1,5})?\/[A-Za-z0-9_/-]*$/.test(app))throw Error('Clean loopback URL required');
 return {sha,url:app+'?golden=1&cp=camp&preset=day&jac=0'};
}
// Vite embeds git rev-parse --short HEAD, not a 40-character SHA.
function buildLabel(expected,full,short,dirty){
 if(full!==expected||dirty||!/^[0-9a-f]{7,40}$/.test(short)||!full.startsWith(short))throw Error('Checkout SHA/cleanliness mismatch');
 return short;
}
function checkout(expected){
 const git=(args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
 const full=git(['rev-parse','HEAD']),short=git(['rev-parse','--short','HEAD']);
 const dirty=git(['status','--porcelain','--untracked-files=no'])!=='';
 return buildLabel(expected,full,short,dirty);
}
function verify(row,pin,label){
 if(row.build!==label||row.seed!==42||row.worldV!==2||row.mapId!=='moontrail')throw Error('Wrong build/world');
 if(row.weather!=='clear'||!Number.isFinite(row.time)||Math.abs(row.time-.45)>1e-6||row.mode!=='first')throw Error('Wrong capture preset');
 if(![row.x,row.z,row.y,row.ground,row.drawCalls,row.triangles].every(Number.isFinite)||Math.hypot(row.x-pin.x,row.z-pin.z)>3||row.drawCalls<1||row.triangles<1)throw Error('Invalid position/render receipt '+pin.id);
 if(row.lastWorld!=='1'||row.benchOverlay||row.online!==false)throw Error('Unexpected save-slot/bench/network state');
}
async function main(){
 const {sha,url}=settings(process.env),label=checkout(sha),dir=resolve('test-results/ridge-live-'+sha.slice(0,12)+'-'+Date.now());
 await mkdir(dir,{recursive:true});
 const report={status:'FAIL',buildExpected:sha,buildLabelExpected:label,url,pins,shots:[],errors:[],method:'Fresh browser; existing Golden no-autosave session; teleport setup, not route traversal; first person; SwiftShader not device performance; no offline asset injection.'};
 let browser,context;
 try{
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist']});
  context=await browser.newContext({viewport:{width:956,height:440},hasTouch:true,isMobile:true});
  await context.addInitScript(()=>{localStorage.setItem('tf.worldV.last','1');});
  const page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  if(new URL(page.url()).origin!==new URL(url).origin)throw Error('Unexpected redirect');
  await page.waitForFunction(()=>window.__tfGolden?.ready||window.__tfGolden?.error,null,{timeout:90000,polling:500});
  await page.waitForFunction(()=>typeof window.__tf?.buildSha==='function'&&typeof window.__tf?.sceneInfo==='function',null,{timeout:90000});
  const init=await page.evaluate(()=>({golden:window.__tfGolden,build:window.__tf.buildSha(),last:localStorage.getItem('tf.worldV.last')}));
  report.init=init;
  if(!init.golden.ready||init.golden.error||init.build!==label||init.last!=='1')throw Error('Wrong private capture boot');
  await page.evaluate(()=>{
   const gate=document.getElementById('rotateGate');if(gate)gate.hidden=true;
   document.getElementById('hud')?.classList.remove('portrait-blocked');
   document.getElementById('tutSkip')?.click();
   const tf=window.__tf;if(tf.state.story)tf.state.story.card=null;
   tf.command({type:'setCameraMode',mode:'first'});tf.command({type:'move',x:0,z:0});
  });
  await page.addStyleTag({content:'#storyCard,#storyPrompt,.story-card,.tf-region-card,[class*=q1-],.toast,#toast{display:none!important}'});
  for(const pin of pins){
   await page.evaluate(p=>{
    const tf=window.__tf,s=tf.state;
    Object.assign(s.player.position,{x:p.x,y:tf.heightAt(p.x,p.z)+1,z:p.z});
    if(s.player.velocity)Object.assign(s.player.velocity,{x:0,y:0,z:0});
    tf.command({type:'look',yaw:Math.atan2(p.tx-p.x,p.tz-p.z),pitch:-.05});
    tf.command({type:'move',x:0,z:0});
    if(s.story)s.story.card=null;
   },pin);
   await page.waitForTimeout(4000);
   const row=await page.evaluate(()=>{
    const tf=window.__tf,s=tf.state,p=s.player.position,v=s.villages.find(v=>v.id==='ridge'),i=tf.sceneInfo();
    return {build:tf.buildSha(),seed:s.seed,worldV:s.worldV,mapId:s.mapId,x:p.x,y:p.y,z:p.z,ground:tf.heightAt(p.x,p.z),yaw:s.player.yaw,weather:s.weather,time:s.timeOfDay,mode:s.cameraMode,drawCalls:i.drawCalls,triangles:i.triangles,lastWorld:localStorage.getItem('tf.worldV.last'),benchOverlay:!!document.getElementById('benchOut'),online:tf.online?.active,village:v?{id:v.id,tier:v.tier,buildings:v.buildings.map(b=>({id:b.id,type:b.type,stage:b.stage,x:b.x,z:b.z}))}:null,sceneInfo:i};
   });
   verify(row,pin,label);
   const png=resolve(dir,pin.id+'.png');await page.screenshot({path:png});
   const bytes=(await stat(png)).size;if(bytes<1024)throw Error('Empty screenshot');
   report.shots.push({id:pin.id,file:pin.id+'.png',bytes,row});
   if(report.errors.length)throw Error('Page error during capture');
  }
  if(report.shots.length!==pins.length)throw Error('Incomplete capture');
  if(checkout(sha)!==label)throw Error('Checkout changed during capture');
  report.status='PASS_LIMITED_CAPTURE_ONLY';
 }catch(e){report.errors.push(String(e));process.exitCode=1;}
 finally{
  if(context)await context.close().catch(e=>{report.errors.push(String(e));});
  if(browser)await browser.close().catch(e=>{report.errors.push(String(e));});
  if(report.errors.length){report.status='FAIL';process.exitCode=1;}
  await writeFile(resolve(dir,'receipt.json'),JSON.stringify(report,null,2));
  console.log(dir,report.status);
 }
}
await main();
