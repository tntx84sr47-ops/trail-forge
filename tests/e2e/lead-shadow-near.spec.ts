/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD perf (owner iPhone bench 2026-12-07, High 752k tris): the shadow pass draws only the vegetation cells inside the
 *  shadow box (sector-cull.ts SHADOW_NEAR_M), the camera pass is unchanged. High keeps every feature. The picture must
 *  not change: a culled frame differs from the all-cells frame (`__tfCull.off`) no more than two culled frames differ
 *  from each other (wind). Emulation (Chromium + SwiftShader, `?gpu=1` keeps the GPU path and its shadows). */
test('shadow pass draws fewer triangles and the picture does not change @956x440', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.evaluate(() => (window as any).__tf.command({ type: 'setQuality', q: 'high' }));
  await page.waitForTimeout(3000);
  for (const spot of ['hill', 'camp']) {
    await page.evaluate((s) => (window as any).__tf.shotSpot(s), spot);
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const w = window as any;
      const grab = () => {
        w.__tfRenderForCapture();
        const cv = document.querySelector('#game-canvas') as HTMLCanvasElement;
        const off = document.createElement('canvas'); off.width = 478; off.height = 220;
        const g = off.getContext('2d')!; g.drawImage(cv, 0, 0, 478, 220);
        return g.getImageData(0, 0, 478, 220).data;
      };
      const share = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
        let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!)) > 24) n++;
        return n / (a.length / 4);
      };
      const culled = w.__tf.sceneInfo();
      const A = grab(); const C = grab();
      w.__tfCull.off = true;
      const full = w.__tf.sceneInfo();
      const B = grab();
      w.__tfCull.off = false;
      return { shadows: culled.shadows, trisCulled: culled.triangles, trisFull: full.triangles, noise: share(A, C), vsFull: share(A, B) };
    });
    console.log('SHADOWNEAR ' + spot + ' ' + JSON.stringify(r));
    expect(r.shadows).toBe(true);
    expect(r.trisCulled).toBeLessThan(r.trisFull);
    expect(r.vsFull).toBeLessThanOrEqual(r.noise + 0.01);
  }
  await browser.close();
});
