// Scratch-only visual QA. Run in repo root with @playwright/test and an approved local Chromium.
const {chromium,expect}=require('@playwright/test');const {pathToFileURL}=require('node:url');const path=require('node:path');const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.TF_TEST_CHROMIUM||'/tmp/chromium'});
try {
  for(const cfg of [{width:956,height:440,motion:'no-preference',touch:true},{width:390,height:844,motion:'reduce',touch:true},{width:1440,height:900,motion:'reduce',touch:false}]){
    const ctx=await browser.newContext({viewport:{width:cfg.width,height:cfg.height},hasTouch:cfg.touch,isMobile:cfg.touch,reducedMotion:cfg.motion});
    const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(process.env.TF_PREVIEW_HTML||'florentia-review.html')).href);
    const step=page.locator('#step-count'),focus=page.locator('#map-focus'),walk=page.locator('#walk'),next=page.locator('#next');
    const activate=async(el)=>cfg.touch?el.tap():el.press('Enter');
    const views=page.locator('[data-view]');
    const order=['workshop','forum','workshop','theatre','market'];let animations=0, wrong=0;
    const polygons = await page.evaluate(()=>[...document.querySelectorAll('svg[data-map]')].map(e=>e.getAttribute('data-map')));
    assert.deepEqual(polygons,['corridor','district','block']);
    for(let i=0;i<5;i++){
      await expect(step).toHaveText(new RegExp('Этап '+(i+1)+' из 5'));
      const pins=await page.locator('svg[data-map]:not([hidden]) [data-pin]:not([hidden])').evaluateAll(e=>e.map(n=>n.getAttribute('data-pin')));
      assert.ok(pins.every(p=>p===order[i]),JSON.stringify(pins));
      const targetTitle=await page.locator('#stage-title').textContent();
      await activate(page.locator('[data-view=corridor]'));
      await expect(page.locator('#stage-title')).toHaveText(targetTitle);
      await expect(walk).toBeDisabled();await expect(next).toBeDisabled();wrong++;
      await activate(focus);await expect(walk).toBeEnabled();await expect(next).toBeDisabled();
      const route=page.locator('[data-route]'), marker=page.locator('[data-walker]');
      if(i===2 || i===4) {
        await expect(route).toBeVisible();
        const pts=(await route.getAttribute('points')).split(' '); if(i===2) page.formerPts=pts; else assert.deepEqual(pts,[...page.formerPts].reverse());
      }
      await activate(walk);
      if(cfg.motion==='no-preference' && (i===2 || i===4)){
        await expect(marker).toBeVisible({timeout:700});animations++;
        await expect(views.first()).toBeDisabled();
      }
      await expect(next).toBeEnabled();await expect(marker).toBeHidden();
      if(i===2&&cfg.width===956&&process.env.TF_PREVIEW_SHOT) await page.screenshot({path:process.env.TF_PREVIEW_SHOT,fullPage:true});
      await activate(next);
    }
    await expect(step).toHaveText('Предпросмотр завершён');await expect(walk).toBeDisabled();await expect(next).toBeDisabled();
    await activate(page.locator('#reset'));await expect(step).toHaveText(/Этап 1 из 5/);
    assert.deepEqual(errors,[]);
    const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,width:innerWidth}));
    assert.equal(layout.overflow,false);
    console.log('PASS',cfg.width+'x'+cfg.height,cfg.touch?'touch':'keyboard',cfg.motion,'5 stops,',wrong,'wrong-scale rejections,',animations,'animated traversals, no horizontal overflow');
    await ctx.close();
  }
} finally{ await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
