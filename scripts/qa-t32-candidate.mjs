import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const context=await browser.newContext({viewport:{width:956,height:440},hasTouch:true,permissions:['clipboard-read','clipboard-write']});
const page=await context.newPage();
const errors=[],consoleMessages=[],failedRequests=[];
page.on('console',m=>{if(['warning','error'].includes(m.type()))consoleMessages.push(m.text());});
page.on('requestfailed',r=>failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:4851/?audiolab=1',{waitUntil:'domcontentloaded',timeout:120000});
 const lab=page.locator('#audio-lab');
 await lab.waitFor({state:'visible',timeout:120000});
 const row=lab.locator('section').filter({has:page.getByText('hit-metal',{exact:true})}).first();
 await row.getByRole('button',{name:'Play',exact:true}).tap({timeout:30000});
 await page.waitForFunction(()=>{const s=document.querySelector('#audio-lab [role=status]')?.textContent??'';return s==='hit-metal'||/^(Audio unavailable|Could not|Audio preview error)/.test(s);},null,{timeout:45000});
 assert.equal(await lab.locator('[role=status]').first().textContent(),'hit-metal');
 await lab.getByRole('button',{name:'Copy report',exact:true}).click();
 const status=lab.locator('[role=status]').first();
 await page.waitForFunction(()=>['Report copied.','Select and copy the report.'].includes(document.querySelector('#audio-lab [role=status]')?.textContent??''),null,{timeout:30000});
 let report='';
 if(await status.textContent()==='Report copied.') report=await page.evaluate(()=>navigator.clipboard.readText());
 else report=await lab.locator('textarea').last().inputValue();
 assert.match(report,/T-32 metrics @24kHz/);
 assert.match(report,/hit-metal: peak=/);
 assert.match(report,/land-hard: peak=/);
 assert.equal(report.split('\n').filter(s=>s.includes('peak=')).length,17);
 await page.screenshot({path:'qa-output/audiolab-956x440.png'});
 assert.deepEqual(errors,[]);
 writeFileSync('qa-output/result.json',JSON.stringify({viewport:[956,440],touch:true,metalPlaybackHandler:true,metricRows:17,pageErrors:errors,subjectiveListening:false},null,2));
 console.log('T32 real client AudioLab smoke passed; not subjective listening or iPhone measurement');
}finally{
 try{await page.screenshot({path:'qa-output/audiolab-final.png',timeout:15000});}catch{}
 let status='unavailable';try{status=await page.locator('#audio-lab [role=status]').first().textContent({timeout:3000});}catch{}
 writeFileSync('qa-output/diagnostics.json',JSON.stringify({status,errors,consoleMessages,failedRequests},null,2));
 console.log(JSON.stringify({status,errors,consoleMessages:consoleMessages.slice(-12),failedRequests:failedRequests.slice(-8)}));
 await browser.close();
}
