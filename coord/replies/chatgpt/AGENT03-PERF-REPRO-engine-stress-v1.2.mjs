// Private diagnostic; copy to checkout root as agent03-engine-stress.mjs.
// Run with installed @playwright/test and an already served PRIVATE build.
// node agent03-engine-stress.mjs http://127.0.0.1:4851/ EXPECTED_SHORT_SHA OUT_DIR
import { chromium } from '@playwright/test';
import { installResourceProbe } from './agent03-engine-resource-probe.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
const [url, sha, outArg] = process.argv.slice(2);
if (!url || !/^[a-f0-9]{7,40}$/.test(sha ?? '') || !outArg) throw Error('usage: URL EXACT_BUILD_SHA OUT_DIR');
const base = new URL(url);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname) || base.protocol !== 'http:' || base.username || base.password || base.search || base.hash) throw Error('local HTTP build only');
const out = resolve(outArg);
await mkdir(out, { recursive: true });
const plan = { cycles: 12, dwellFrames: 24, warmCycles: 3, quality: ['low','medium'], spots: ['camp','forest','village','lake','hill','camp'] };
const report = { probeVersion: 2, expected: sha, plan, environment: 'Chromium SwiftShader; diagnostic, not device performance', samples: [], errors: [], blockedOrigins: [], status: 'INCOMPLETE' };
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === base.origin || ['data:','blob:','about:'].includes(u.protocol)) return route.continue();
    if (!report.blockedOrigins.includes(u.origin)) report.blockedOrigins.push(u.origin);
    return route.abort();
  });
  if (typeof context.routeWebSocket !== 'function') throw Error('Playwright websocket interception required');
  await context.routeWebSocket('**/*', ws => ws.close({ code: 1000, reason: 'private offline stress' }));
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(String(e)));
  page.on('crash', () => report.errors.push('page crashed'));
  const target = new URL(base);
  target.searchParams.set('world','2');
  target.searchParams.set('gpu','1');
  target.searchParams.set('mem','1');
  await page.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => {
    const t = window.__tf;
    return t?.buildSha && t?.shotSpot && t?.goCamp && t?.stats && t?.gpuMem && window.__tfLoad?.coreReady;
  }, null, { timeout: 120000 });
  const actual = await page.evaluate(() => window.__tf.buildSha());
  report.actual = actual;
  if (actual !== sha) throw Error('served build mismatch: ' + actual);
  // Never run the acceptance benchmark in the same page as the stress probe.
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    window.__tf.command({type:'move',x:0,z:0,sprint:false});
    window.__tf.goCamp();
  });
  report.initialResources = await page.evaluate(installResourceProbe);
  for (let cycle = 0; cycle < plan.cycles; cycle++) {
    // Alternate tier each cycle; compare anchors only to anchors of same tier.
    const quality = plan.quality[cycle % plan.quality.length];
    await page.evaluate(q => window.__tf.command({type:'setQuality',q}), quality);
    await page.waitForFunction(q => window.__tf.stats().quality === q, quality, { timeout: 30000 });
    for (let ordinal = 0; ordinal < plan.spots.length; ordinal++) {
      const spot = plan.spots[ordinal];
      await page.evaluate(s => window.__tf.shotSpot(s), spot);
      await page.evaluate(n => new Promise((resolve,reject) => {
        let i=0, id=0;
        const timeout=setTimeout(()=>{cancelAnimationFrame(id);reject(Error('frame dwell timeout'));},60000);
        function next(){ if(++i>=n){clearTimeout(timeout);resolve();}else id=requestAnimationFrame(next); }
        id=requestAnimationFrame(next);
      }), plan.dwellFrames);
      const sample = await page.evaluate(() => {
        const t = window.__tf;
        const p = t.state.player.position;
        // stats() is read-only; sceneInfo() forces another render, so avoid it.
        return { lifecycle:window.__agent03Resources.scan(), stats:t.stats(), mem:t.gpuMem(), position:{x:p.x,y:p.y,z:p.z}, counts:t.counts(), pending:t.assets().pending, mapId:t.state.mapId, visible:document.visibilityState };
      });
      if (sample.stats.quality !== quality || sample.visible !== 'visible' || !Number.isFinite(sample.position.x) || !Number.isFinite(sample.position.z)) throw Error('invalid sample state');
      for (const k of ['geometries','textures','drawCalls','triangles']) if (!Number.isFinite(sample.stats[k]) || sample.stats[k]<0) throw Error('invalid counter '+k);
      report.samples.push({cycle,ordinal,spot,quality,...sample});
      if (report.errors.length) throw Error('page error during stress');
    }
    const rows=report.samples.filter(s=>s.cycle===cycle);
    const dist=(a,b)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);
    if(dist(rows[0],rows.at(-1))>2)throw Error('camp anchor drift');
    if(dist(rows[0],rows[2])<10)throw Error('village travel not verified');
    if(dist(rows[0],rows[1])<2)throw Error('forest travel not verified');
    await page.screenshot({ path:join(out,'camp-cycle-'+String(cycle).padStart(2,'0')+'.png'),timeout:60000 });
    await writeFile(join(out,'stress.json'), JSON.stringify(report,null,2));
  }
  report.status='CAPTURE_COMPLETE';
} catch(e) {
  report.errors.push(String(e));
  process.exitCode=1;
} finally {
  if(browser) await browser.close().catch(e=>report.errors.push(String(e)));
  await writeFile(join(out,'stress.json'),JSON.stringify(report,null,2));
}
