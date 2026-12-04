const { chromium } = require('/agent/repos/tmp-9d74054ee3be2b81/node_modules/@playwright/test');
(async()=>{const b=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:956,height:440},hasTouch:true,isMobile:true});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text()))errs.push(m.type()+':'+m.text().slice(0,200))});
await p.goto('http://127.0.0.1:4863/?gfxlab=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Next view'),null,{timeout:180000});
await p.waitForTimeout(8000);
const tap=async(t)=>{const xy=await p.evaluate((t)=>{const r=[...document.querySelectorAll('button')].find(b=>b.textContent===t).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}},t);await p.touchscreen.tap(xy.x,xy.y);};
const txt=()=>p.evaluate(()=>document.querySelector('button').parentElement.lastChild.textContent);
const out=[];
for(let v=0;v<3;v++){
 for(const mode of ['After','Before']){
  const cur=await p.evaluate(()=>document.querySelector('button').textContent);
  if(cur!==mode) await tap(cur); // toggle
  await p.waitForTimeout(9000);
  const s=await txt();out.push(`view${v} ${mode}: ${s}`);
  await p.screenshot({path:`/tmp/qa15/gfxlab-v${v}-${mode}-956x440.png`});
 }
 await tap('Next view');await p.waitForTimeout(500);
}
console.log(out.join('\n'));console.log('errs',JSON.stringify(errs.slice(0,6)));await b.close();})();
