import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:956,height:440},hasTouch:true});
const errors=[],shaderErrors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|shader compilation|gfx (terrain|water) hook: baseline changed/i.test(m.text()))shaderErrors.push(m.text());});
const records=[];
async function capture(name,after,revision,night){
 await page.waitForFunction(a=>{const d=window.__tfGfxLab;return d?.after===a.after&&d.revision===a.revision&&d.night===a.night&&d.frames>=3;},{after,revision,night},{timeout:120000});
 const d=await page.evaluate(()=>({...window.__tfGfxLab,canvas:[document.querySelector('#game-canvas').width,document.querySelector('#game-canvas').height]}));
 assert.ok(d.calls>0&&d.triangles>0&&Number.isFinite(d.p95));
 assert.ok(d.forestReady&&d.forestInstances>0,'authored GLB forest required');
 records.push({name,...d});
 await page.screenshot({path:'qa-output/'+name+'.png'});
}
try{
 await page.goto('http://127.0.0.1:4851/?gfxlab=1',{waitUntil:'domcontentloaded',timeout:120000});
 await capture('camp-after',true,0,false);
 await page.getByRole('button',{name:'After',exact:true}).click();
 await capture('camp-before',false,1,false);
 assert.equal(records[0].spot,records[1].spot);
 assert.deepEqual(records[0].canvas,records[1].canvas);
 await page.getByRole('button',{name:'Before',exact:true}).click();
 await page.getByRole('button',{name:'Next view',exact:true}).click();
 await capture('second-view-after',true,3,false);
 await page.getByRole('button',{name:'Day/night',exact:true}).click();
 await capture('second-view-night',true,4,true);
 assert.deepEqual(errors,[]);
 assert.deepEqual(shaderErrors,[]);
}finally{
 writeFileSync('qa-output/gfx-result.json',JSON.stringify({records,errors,shaderErrors,physicalPhone:false,renderer:'SwiftShader'},null,2));
 await browser.close();
}
