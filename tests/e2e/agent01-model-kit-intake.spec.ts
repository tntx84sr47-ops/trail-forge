import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

// Agent 01, explicit opt-in; private local Vite only. No owner saves, no public URL.
test.skip(process.env.TF_AGENT01_INTAKE !== '1', 'Private integration fault injection, explicitly opt in');
const app = new URL(APP);
const variant = process.env.TF_AGENT01_VARIANT ?? 'unspecified';
// The game's default build may point at a live multiplayer server. Keep this test local.
function privateUrl(query: string) {
  const url = new URL(query, app);
  url.searchParams.set('server', `ws://${app.host}/tf-ws`);
  return url.href;
}
function localOnly() {
  if (app.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(app.hostname))
    throw Error('Agent01 requires private localhost Vite');
}
async function snapshot(page: Page) {
  return page.evaluate(() => {
    const tf = (window as any).__tf;
    const roots = tf.scene.children.filter((x: any) => x.name === 'undergrowth');
    const rocks = roots.flatMap((x: any) => x.children.filter((m: any) => m.name === 'glb-rocks'));
    return {
      sha: tf.buildSha(), map: tf.state.mapId, seed: tf.state.seed, worldV: tf.state.worldV, quality: tf.state.quality,
      roots: roots.length, groups: roots.map((x: any) => x.uuid),
      rocks: rocks.map((m: any) => ({
        capacity: m.instanceMatrix.count, drawn: m.count,
        vertices: m.geometry.attributes.position.count,
        colors: m.geometry.attributes.color?.count ?? 0,
      })).sort((a: any, b: any) => a.capacity - b.capacity),
      stats: tf.stats(),
    };
  });
}
test('agent01: transient GLB failure recovers in the actual scene', async ({}, info) => {
  localOnly();
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const results: any[] = [];
  try {
    for (const inject of [false, true]) {
      const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      let requests = 0;
      const failures: string[] = [];
      page.on('pageerror', e => failures.push(e.message));
      try {
        await page.route(/\/assets\/rocks\/rock_b\.glb(?:\?.*)?$/, async route => {
          requests++;
          if (inject && requests === 1) await route.abort('failed');
          else await route.continue();
        });
        await page.goto(privateUrl('?world=2&census=1'), {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => !!(window as any).__tf?.scene, null, {timeout:90_000});
        await page.evaluate(() => {
          const tf = (window as any).__tf;
          document.getElementById('tutSkip')?.click();
          tf.command({type:'setQuality',q:'low'});
          tf.goCamp();
        });
        // A recovered variant must really attach to the current undergrowth, not just return HTTP 200.
        let complete = true;
        try {
          await expect.poll(async () => {
            const s = await snapshot(page);
            return s.quality === 'low' && s.roots === 1 && s.rocks.length === 3 && s.rocks.every((r: any) => r.capacity > 0 && r.colors === r.vertices);
          }, {timeout:60_000}).toBe(true);
        } catch { complete = false; }
        const state = await snapshot(page);
        await info.attach(inject ? 'fault-scene' : 'healthy-scene', {body:await page.screenshot(),contentType:'image/png'});
        results.push({inject,requests,complete,state,failures});
      } finally { await ctx.close(); }
    }
    await info.attach('model-kit-receipt', {body:JSON.stringify({variant,results},null,2),contentType:'application/json'});
    const [healthy,fault] = results;
    expect(healthy.complete, 'healthy control must actually attach all three variants').toBe(true);
    expect(healthy.requests, 'interceptor must see the normal request').toBeGreaterThanOrEqual(1);
    expect(fault.requests, 'failed request must be retried').toBeGreaterThanOrEqual(2);
    expect(fault.complete, 'all three variants must attach after recovery').toBe(true);
    expect(fault.state.map).toBe(healthy.state.map);
    expect(fault.state.seed).toBe(healthy.state.seed);
    expect(fault.state.worldV).toBe(healthy.state.worldV);
    expect(fault.state.sha).toBe(healthy.state.sha);
    expect(fault.state.rocks.map((r: any) => [r.capacity,r.vertices,r.colors])).toEqual(healthy.state.rocks.map((r: any) => [r.capacity,r.vertices,r.colors]));
    expect([...healthy.failures,...fault.failures]).toEqual([]);
  } finally { await browser.close(); }
});

// Existing scene debug API gives actual renderer counters. Report trends, not an invented memory threshold.
test('agent01: repeated quality rebuilds retain one active undergrowth group', async ({}, info) => {
  localOnly();
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  try {
    const page = await browser.newPage({viewport:{width:956,height:440},hasTouch:true,serviceWorkers:'block'});
    await page.goto(privateUrl('?world=2&mem=1'));
    await page.waitForFunction(() => !!(window as any).__tf?.scene, null, {timeout:90_000});
    await page.evaluate(() => {document.getElementById('tutSkip')?.click(); (window as any).__tf.goCamp();});
    const samples: any[] = [];
    for (const q of ['low','medium','low','medium','low','medium','low']) {
      const before = samples.at(-1);
      await page.evaluate(q => (window as any).__tf.command({type:'setQuality',q}),q);
      await expect.poll(async () => {
        const s = await snapshot(page);
        return s.quality === q && s.roots === 1 && s.rocks.length === 3 &&
          (!before || s.groups[0] !== before.groups[0]);
      }, {timeout:60_000}).toBe(true);
      await page.waitForTimeout(1500);
      const settled = await snapshot(page);
      expect(settled.quality).toBe(q);
      expect(settled.roots).toBe(1);
      expect(settled.rocks).toHaveLength(3);
      samples.push(settled);
    }
    await info.attach('quality-rebuild-receipt',{body:JSON.stringify({variant,samples},null,2),contentType:'application/json'});
    expect(samples.every(s => s.roots === 1 && s.rocks.length === 3)).toBe(true);
    expect(new Set(samples.map(s => s.groups[0])).size, 'each of seven alternating samples is a distinct scene group').toBe(7);
    // Software GL may intentionally use low vegetation for every tier. Do not assert tier counts here.
    expect(samples.filter(s=>s.quality==='low').map(s=>s.rocks.map((r:any)=>r.capacity)))
      .toEqual(Array.from({length:4},()=>samples[0].rocks.map((r:any)=>r.capacity)));
  } finally { await browser.close(); }
});
