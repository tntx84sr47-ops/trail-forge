import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';
const base=path.dirname(fileURLToPath(import.meta.url)), app='http://127.0.0.1:4897';
const bin=process.env.TF_TEST_CHROMIUM;
if (!bin) throw new Error('Set TF_TEST_CHROMIUM to an approved, installed Chromium binary.');
fs.mkdirSync(path.join(base,'evidence'),{recursive:true});
const server=spawn(process.execPath,['./node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4897','--strictPort'],{cwd:path.join(base,'client'),env:{...process.env,VITE_TF_SERVER:'http://127.0.0.1:1'},stdio:['ignore','pipe','pipe']});
const logfile=fs.createWriteStream(path.join(base,'evidence','flor-native-vite.log'));
server.stdout.pipe(logfile);server.stderr.pipe(logfile);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const modal='body > div[style*="z-index: 900"]';
let browser;
const out={kind:'isolated native WebGL + production G6 module; not integrated gameplay',cases:[]};
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(app+'/flor-g6-native-fixture.html')).ok){ready=true;break;}}catch{}await sleep(180);}
 assert(ready);
 browser=await chromium.launch({headless:true,executablePath:bin,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 out.browser=browser.version();
 for(const reducedMotion of ['no-preference','reduce']){
   const reduced=reducedMotion==='reduce', viewport=reduced?{width:844,height:390}:{width:956,height:440};
   const p=await browser.newPage({viewport,hasTouch:true,isMobile:true,reducedMotion});
   const errors=[], hits=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/g6/cutscenes/'))hits.push(r.url());});
   await p.route('**/*',r=>r.request().url().startsWith(app+'/')?r.continue():r.abort());
   await p.goto(app+'/flor-g6-native-fixture.html',{waitUntil:'domcontentloaded',timeout:30000});
   await p.waitForFunction(()=>window.florProof?.draw()>1,null,{timeout:15000});
   console.log('BOOT',reducedMotion);
   const original=await p.evaluate(()=>({camera:florProof.camera(),webgl:florProof.context}));
   assert.equal(await p.locator(modal).count(),0);
   assert(await p.locator('#preview').isDisabled());
   await p.locator('#marker').tap();assert(await p.locator('#preview').isDisabled());
   assert.equal(hits.length,0);assert.equal(await p.locator(modal).count(),0);
   await p.locator('#arrive').tap();
   const result={reducedMotion,viewport,original,routeNoAutoplay:true,noPreviewFetchBeforeOptIn:true};
   assert.equal(hits.length,0);assert.equal(await p.locator(modal).count(),0);
   if(reduced){
      assert(await p.locator('#preview').isDisabled());assert.match(await p.locator('#prompt').textContent(),/Ask at/);
      assert.deepEqual(await p.evaluate(()=>florProof.camera()),original.camera);
      await p.screenshot({path:path.join(base,'evidence','flor-g6-reduced-844x390.png')});
      result.reducedOrdinaryPrompt=true;
   }else{
      await p.locator('#preview').tap();await p.locator(modal).waitFor();
      await p.waitForFunction(()=>florProof.samples.length>=5&&document.querySelector('body > div[style*="z-index: 900"]')?.textContent?.includes('Флоренция'),null,{timeout:10000});
      const dist=await p.evaluate(()=>Math.hypot(...florProof.samples.at(-1).p.map((x,i)=>x-florProof.samples[0].p[i])));
      assert(dist>.01);assert.equal(hits.length,1);assert(hits[0].endsWith('/florentia_b01_arrival_review.json'));
      result.actualNativeCameraTravelM=dist;
      await p.screenshot({path:path.join(base,'evidence','flor-g6-optin-956x440.png')});
      await p.waitForFunction(()=>document.querySelector('body > div[style*="z-index: 900"]')?.textContent?.includes('Подойдём к лавке'),null,{timeout:24000});
      await p.screenshot({path:path.join(base,'evidence','flor-g6-market-956x440.png')});
      result.finalPlateThroughActualClock=true;
      const button=p.locator(modal+' button'), rect=await button.boundingBox();assert(rect.height>=56);
      await button.tap();await p.locator(modal).waitFor({state:'detached'});
      assert.deepEqual(await p.evaluate(()=>florProof.camera()),original.camera);
      assert.match(await p.locator('#prompt').textContent(),/Ask at/);assert(await p.locator('#preview').isDisabled());
      result.skipRestoresCameraAndOrdinaryPrompt=true;result.skipTouchHeight=rect.height;
   }
   assert.deepEqual(errors,[]);
   assert.equal(await p.evaluate(()=>localStorage.length),0);
   result.noLocalStorageWrite=true;out.cases.push(result);
   await p.close();
 }
 fs.writeFileSync(path.join(base,'evidence','flor-g6-native-receipt.json'),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));
}catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.kill();}
