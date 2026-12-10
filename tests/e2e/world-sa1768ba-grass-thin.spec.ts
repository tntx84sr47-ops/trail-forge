/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** WORLD S-a1768ba stage 2: far grass (cells past 50 m: every 2nd blade, past 80 m: every 3rd) and far undergrowth are thinned like
 *  far groves — a blade there is about a pixel wide. Same page, same camp view on v2 High: thinning off vs on, so random scatter
 *  does not matter. Chromium + SwiftShader emulation at 956x440, not a physical iPhone. */
test('far grass and undergrowth are thinned on v2 High (fewer triangles, near ones untouched)', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  await page.evaluate(() => {
    const tf = (window as any).__tf; tf.command({ type: 'setQuality', q: 'high' });
    tf.state.weather = 'clear'; tf.state.timeOfDay = 0.42;
    tf.goCamp(); tf.lookTrees(); tf.command({ type: 'look', yaw: 0.35, pitch: -0.02 });
  });
  await page.waitForTimeout(5000);
  const tris = () => page.evaluate(() => {
    const top: string[] = (window as any).__tfTris().top;
    const k = (n: string) => Number(/: (\d+)k/.exec(top.find((r) => r.startsWith(n + ':')) ?? ': 0k')![1]);
    return { grass: k('grass'), under: k('undergrowth') };
  });
  const thinned = await tris();
  const saved = await page.evaluate(() => {
    const o = (window as any).__tfCullOpts; const keep = { g: [o.grass.thinDist, o.grass.thin3Dist], u: [o.undergrowth.thinDist, o.undergrowth.thin3Dist] };
    for (const n of ['grass', 'undergrowth']) { delete o[n].thinDist; delete o[n].thin3Dist; }
    return keep;
  });
  expect(saved.g).toEqual([50, 80]);
  await page.waitForTimeout(1500);
  const full = await tris();
  console.log('grass/undergrowth k tris, thinned vs full:', JSON.stringify(thinned), JSON.stringify(full));
  expect(full.grass).toBeGreaterThan(50);
  expect(thinned.grass).toBeLessThanOrEqual(full.grass * 0.88);
  expect(thinned.under).toBeLessThan(full.under);
  expect(thinned.grass).toBeGreaterThan(full.grass * 0.4); // the near meadow stays whole
  await browser.close();
});
