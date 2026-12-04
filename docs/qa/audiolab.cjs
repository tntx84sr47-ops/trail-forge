const { chromium } = require('/agent/repos/tmp-9d74054ee3be2b81/node_modules/@playwright/test');
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs=[]; page.on('pageerror', e => errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error') errs.push('console:'+m.text()); });
  await page.goto('http://127.0.0.1:4861/?audiolab=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#audio-lab', { timeout: 60000 });
  await page.waitForTimeout(1500);
  const status = () => page.evaluate(() => document.querySelectorAll('#audio-lab [role=status]')[1].textContent);
  const names = await page.evaluate(() => [...document.querySelectorAll('#audio-lab code')].map(c => c.textContent));
  console.log('rows', names.length, 'before:', await status());
  await page.screenshot({ path: '/tmp/qa15/audiolab-956x440-top.png' });
  const foley = names.filter(n => /foley|step|cloth|door|chest|footstep|rustle|pickup|craft|hit|swing/i.test(n));
  console.log('foley-ish', foley.join(','));
  let prev=''; const results = {};
  const secNames = await page.evaluate(() => [...document.querySelectorAll('#audio-lab section')].map(sec => sec.querySelector('code')?.textContent||null));
  const A2 = await page.evaluate(() => { const h=[...document.querySelectorAll('#audio-lab h1')]; return h.map(x=>x.textContent); });
  console.log('h1s', JSON.stringify(A2), 'sections', secNames.length);
  const t0=Date.now();
  for (let i=0;i<secNames.length;i++) {
    const n = secNames[i]; if(!n) continue;
    const pos = await page.evaluate((i) => { const row = document.querySelectorAll('#audio-lab section')[i]; row.scrollIntoView({block:'center'}); const btn=[...row.querySelectorAll('button')].find(b=>b.textContent==='Play'); if(!btn) return null; const r=btn.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; }, i);
    if(!pos){results[n+'#'+i]='no-play-btn';continue;}
    await page.waitForTimeout(60);
    const pos2 = await page.evaluate((i) => { const row = document.querySelectorAll('#audio-lab section')[i]; const btn=[...row.querySelectorAll('button')].find(b=>b.textContent==='Play'); const r=btn.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; }, i);
    await page.touchscreen.tap(pos2.x, pos2.y);
    let st=''; for (let t=0;t<30;t++){ await page.waitForTimeout(100); st=await status(); if(st===n||/^(Restricted|Audio|Could)/.test(st)) break; }
    results[n+'#'+i] = st; prev=st;
    if (i===0) await page.screenshot({ path: '/tmp/qa15/audiolab-956x440-after-play.png' });
  }
  console.log('sweep ms', Date.now()-t0);
  const bad = Object.entries(results).filter(([n,s]) => s !== n.split('#')[0]);
  console.log('played ok', Object.keys(results).length-bad.length, '/', Object.keys(results).length);
  console.log('not-ok', JSON.stringify(bad));
  // copy report
  await page.evaluate(() => { const r=document.querySelector('#audio-lab'); r.scrollTop=0; });
  const cr = await page.evaluate(() => { const btn=[...document.querySelectorAll('#audio-lab button')].find(b=>b.textContent==='Copy report'); btn.scrollIntoView(); const r=btn.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  await ctx.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
  await page.touchscreen.tap(cr.x, cr.y); await page.waitForTimeout(800);
  console.log('status after copy:', await status());
  const rep = await page.evaluate(async()=>{ const t=document.querySelector('#audio-lab textarea'); if(t) return t.value; try{return await navigator.clipboard.readText();}catch(e){return 'clip-fail:'+e.message;} });
  require('fs').writeFileSync('/tmp/qa15/audiolab-report.txt', rep);
  await page.screenshot({ path: '/tmp/qa15/audiolab-956x440-report.png' });
  console.log('errors', JSON.stringify(errs.slice(0,8)));
  await b.close();
})();
