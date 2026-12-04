import {test,expect} from '@playwright/test';
import {launch,tap,centerOf} from './helpers/touch';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
test('starter shelter actual game, spawn and approach',async()=>{
 test.setTimeout(420000);
 mkdirSync('qa-output',{recursive:true});
 const {browser,page,cdp}=await launch({width:956,height:440},'?gpu=1&world=2');
 const errors:string[]=[],shaders:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/shader error|VALIDATE_STATUS false|WebGLProgram.*error/i.test(m.text()))shaders.push(m.text());});
 const records:unknown[]=[];
 async function capture(name:string){
  await page.waitForTimeout(1600);
  const report=await page.evaluate(()=>{const tf=(window as any).__tf;return {state:{pos:tf.state.player.position,quality:tf.state.quality,worldV:tf.state.worldV,time:tf.state.timeOfDay},scene:tf.sceneInfo()}});
  await page.evaluate(()=>{(window as any).__tfIdle=true;});
  try{
   const path='qa-output/'+name+'.png';await page.screenshot({path,timeout:120000});
   const png=readFileSync(path);expect(png.readUInt32BE(16)).toBe(956);expect(png.readUInt32BE(20)).toBe(440);
   records.push({name,bytes:png.length,...report});writeFileSync('qa-output/camp-report.json',JSON.stringify({records,errors,shaders,physicalPhone:false},null,2));
  }finally{await page.evaluate(()=>{(window as any).__tfIdle=false;});}
 }
 try{
  await page.evaluate(()=>{const tf=(window as any).__tf;document.getElementById('tutSkip')?.click();tf.state.panel=null;tf.state.dialog=null;tf.goCamp();tf.state.timeOfDay=.45;tf.state.weather='clear';});
  await capture('camp-day-normal-camera');
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.timeOfDay=.05;tf.state.weather='clear';});
  await capture('camp-night-normal-camera');
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.state.timeOfDay=.45;tf.state.weather='rain';tf.shotSpot('camp');});
  await capture('camp-rain-wide-view');
  await page.evaluate(()=>{const tf=(window as any).__tf;tf.shotSpot(null);tf.goCamp();tf.state.weather='clear';});
  // Real hotbar touch verifies the client remains interactive after capture/release.
  const sel='#hotbar [data-h="1"]';await page.waitForSelector(sel,{state:'visible'});
  await tap(cdp,await centerOf(page,sel),80);
  await page.waitForFunction(()=>{const s=(window as any).__tf.state;return s.hotbar[s.hotbarIndex]==='pick'},null,{timeout:30000});
  expect(errors).toEqual([]);expect(shaders).toEqual([]);
 }finally{await browser.close();}
});
