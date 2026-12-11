import { test, expect, type Page } from '@playwright/test';
import { launch, bootSettled } from './helpers/touch';
import { lifecycleProbe, type Sample } from './helpers/w204-lifecycle-probe.mjs';

// Copy probe.mjs and probe.d.mts into tests/e2e/helpers with the names below.
// Explicit mode: do not silently treat an unpatched baseline as a passing candidate.
const mode = process.env.TF_LIFETIME_MODE;
const roots = ['lake', 'grass', 'reeds', 'trees'] as const;
async function settle(page: Page, quality: string, previous?: Sample['roots']) {
  await page.waitForFunction(({ q, prev, names }) => {
    const w = window as any;
    const tf = w.__tf;
    if (!tf?.scene || tf.stats().quality !== q) return false;
    const found = names.map((name: string) => tf.scene.children.find((o: any) => o.name === name));
    if (found.some((o: any) => !o) || !found[3].userData.lod) return false;
    if (prev && names.some((name: keyof typeof prev, i: number) => found[i].uuid === prev[name])) return false;
    const terrain = w.__tfTerrain;
    return !terrain?.pending && !terrain?.morphing;
  }, {q:quality,prev:previous,names:roots}, {timeout:120_000,polling:250});
  // Wait actual rendered frames, not just the quality value written into state.
  await page.evaluate(async () => { for (let i=0;i<8;i++) await new Promise<void>(r=>requestAnimationFrame(()=>r())); });
  await page.waitForTimeout(1500);
  return page.evaluate(lifecycleProbe,{action:'sample',expectedQuality:quality});
}

test('W2-04: private world resources are released across three high-low-high cycles', async ({},testInfo) => {
  test.setTimeout(600_000);
  expect(['baseline','candidate']).toContain(mode);
  const {browser,page}=await launch({width:956,height:440},'?world=2&gpu=1&mem=1');
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const rows:unknown[]=[];
  try {
    await bootSettled(page);
    await page.evaluate(()=>{document.getElementById('tutSkip')?.click();(window as any).__tf.goCamp();(window as any).__tf.command({type:'setQuality',q:'high'});});
    const start=await settle(page,'high');rows.push({stage:'start',sample:start});
    let previous=start;
    for(const q of ['low','high','low','high','low','high']){
      const armed=await page.evaluate(lifecycleProbe,{action:'arm',expectedQuality:previous.quality});
      expect(armed.roots).toEqual(previous.roots);
      await page.evaluate(q=>(window as any).__tf.command({type:'setQuality',q}),q);
      await settle(page,q,armed.roots);
      const result=await page.evaluate(lifecycleProbe,{action:'collect',expectedQuality:q});
      rows.push({stage:q,armed,result});
      expect(result.remaining).toBe(0);
      expect(result.sharedDisposed).toEqual([]);
      expect(result.events!.length).toBeGreaterThan(0);
      expect(result.build).toBe(start.build);
      expect([result.map,result.seed,result.worldV]).toEqual([start.map,start.seed,start.worldV]);
      expect(result.drawCalls).toBeGreaterThan(0);
      if(mode==='candidate') expect(result.missing).toEqual([]);
      else expect(result.missing!.length).toBeGreaterThan(0);
      previous=result;
    }
    expect(errors).toEqual([]);
    // Actual counts retained as evidence, not arbitrary memory thresholds. Other owners' caches can grow.
    await page.screenshot({path:testInfo.outputPath('final-high.png')});
  } finally {
    await testInfo.attach('w204-lifetime-receipt',{body:JSON.stringify({mode,scope:'software WebGL; not physical device',rows,errors},null,2),contentType:'application/json'});
    await browser.close();
  }
});
