
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const base = process.env.TF_APP ?? 'http://127.0.0.1:4879/';
const exe = process.env.TF_TEST_CHROMIUM ?? '/tmp/chromium';
const mode = process.env.TF_EXPECT_JOURNAL ?? 'baseline';
const browser = await chromium.launch({headless:true,executablePath:exe,args:['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
try {
  const page = await browser.newPage({viewport:{width:956,height:440},hasTouch:true,isMobile:true});
  page.on('pageerror',e=>console.error('PAGE-ERROR',e.message));
  await page.goto(base+'?world=2&seed=42', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.__tf?.goCamp,null,{timeout:90000});
  await page.evaluate(()=>{
    const gate=document.getElementById('rotateGate'); if(gate)gate.hidden=true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf=window.__tf,s=tf.state;
    tf.command({type:'setQuality',q:'low'});
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    if(s.story)s.story.card=null;
    s.dialog=null;
    if(s.quests?.scenes)s.quests.scenes.length=0;
    Object.assign(s.quests.done,{prologue:1,ch1_bridge:1,ch2_net:1});
    // Explicit private mid-campaign fixture, not a claim of playing three chapters.
    s.quests.active={ch3_shrine:{step:'enter',count:0,since:s.simTime}};
    Object.assign(s.player.position,{x:273,z:-195,y:tf.heightAt(273,-195)+1});
  });
  const start=await page.evaluate(()=>({wv:window.__tf.state.worldV,step:window.__tf.state.quests.active?.ch3_shrine?.step,id:window.__tf.state.mapId}));
  console.log('FIXTURE',JSON.stringify(start)); assert.deepEqual(start,{wv:2,step:'enter',id:'moontrail'});
  await page.evaluate(()=>window.__tf.command({type:'openPanel',panel:'journal'}));
  await page.locator('#q1-tabs [data-q1tab="chapters"]').click();
  const btn=page.locator('[data-ql-map="ch3_shrine"]');
  await btn.scrollIntoViewIfNeeded();
  await btn.tap();
  if(mode==='baseline'){
    await page.locator('.craftmap-sheet').waitFor();
    assert.equal(await page.evaluate(()=>window.__tf.state.panel),'craftmap');
    assert.equal(await page.locator('#mapV2').isVisible(),false);
    if(process.env.TF_SHOT)await page.screenshot({path:process.env.TF_SHOT});
    console.log('NATIVE BASELINE: selected ch3_shrine journal button visibly opened recipe map, not WORLD map.');
  }else{
    await page.locator('#mapV2').waitFor();
    await page.waitForFunction(()=>document.querySelector('#mapV2Canvas').dataset.goal==='255,-195');
    assert.equal(await page.evaluate(()=>window.__tf.state.panel),null);
    assert.equal(await page.locator('.craftmap-sheet').count(),0);
    assert.equal(await page.locator('#mapV2Canvas').getAttribute('data-pin'),'');
    assert.equal(await page.locator('#mapV2Canvas').getAttribute('data-route-to'),'255,-195');
    if(process.env.TF_SHOT)await page.screenshot({path:process.env.TF_SHOT});
    console.log('NATIVE CANDIDATE: selected ch3_shrine journal button opened WORLD map, active goal 255,-195, no recipe panel or sticky pin.');
  }
} finally { await browser.close(); }

