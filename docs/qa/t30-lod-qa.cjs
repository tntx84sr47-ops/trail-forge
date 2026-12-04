// QA of T30 candidate (#18): After/Before x LOD70/Full forest, 956x440 touch viewport, SwiftShader.
// Usage: PORT=4861 SPOTS=2 OUT=docs/shots/qa-t30 node docs/qa/t30-lod-qa.cjs
// Timings are SwiftShader (CPU) numbers: browser correctness only, NOT phone/GPU FPS.
const { chromium } = require('@playwright/test');
const fs = require('fs');
const PORT = process.env.PORT || '4861';
const SPOTS = Number(process.env.SPOTS || 2);
const OUT = process.env.OUT || 'docs/shots/qa-t30';
const WAIT_MS = Number(process.env.WAIT_MS || 120000);
const JSON_OUT = process.env.JSON_OUT || 'docs/qa/t30-lod-qa.json';

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 956, height: 440 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (/Shader Error|VALIDATE_STATUS|shader compilation/i.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/?gfxlab=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__tfGfxLab, undefined, { timeout: 120000 });
  const lab = () => page.evaluate(() => window.__tfGfxLab);
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const results = [];
  fs.mkdirSync(OUT, { recursive: true });
  for (let s = 0; s < SPOTS; s++) {
    for (const [after, lod] of [[true, true], [false, true], [true, false], [false, false]]) {
      let d = await lab();
      if (d.after !== after) await click(d.after ? 'After' : 'Before');
      d = await lab();
      if (d.lodEnabled !== lod) await page.getByRole('button', { name: /^(LOD 70m|Full forest)$/ }).click();
      const rev0 = (await lab()).revision;
      const t0 = Date.now();
      await page.waitForFunction((r) => { const x = window.__tfGfxLab; return x.revision >= r && x.measurementReady; }, rev0, { timeout: WAIT_MS, polling: 500 }).catch(() => {});
      await page.waitForTimeout(700);
      d = await lab();
      const name = `s${s}-${d.spot.replace(/\W+/g, '_')}-${after ? 'after' : 'before'}-${lod ? 'lod70' : 'full'}`;
      await page.evaluate(() => {
        const native = window.requestAnimationFrame.bind(window);
        const held = [];
        window.__held = held;
        window.requestAnimationFrame = (cb) => { held.push(cb); return -held.length; };
        window.__resume = () => { window.requestAnimationFrame = native; for (const cb of held.splice(0)) native(cb); };
      });
      await page.waitForFunction(() => window.__held && window.__held.length > 0, undefined, { timeout: 60000 }).catch(() => {});
      await page.screenshot({ path: `${OUT}/${name}-956x440.png`, timeout: 120000 });
      await page.evaluate(() => window.__resume());
      results.push({ name, ms: Date.now() - t0, spot: d.spot, after, lod, calls: d.calls, triangles: d.triangles, p95: d.p95, frames: d.frames, measured180: d.measurementReady, forestInstances: d.forestInstances, forestNear: d.forestNear, forestFar: d.forestFar, inventory: d.inventory });
      console.log(name, 'calls', d.calls, 'tris', d.triangles, 'p95', d.p95?.toFixed(1), 'frames', d.frames, 'near/far', d.forestNear, d.forestFar);
      fs.writeFileSync(JSON_OUT, JSON.stringify({ renderer: 'SwiftShader', physicalPhone: false, results, errors }, null, 2));
    }
    await click('Next view');
  }
  fs.writeFileSync(JSON_OUT, JSON.stringify({ renderer: 'SwiftShader', physicalPhone: false, results, errors }, null, 2));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
