import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* G1 shots: 5 spots × day / sunset / night + rain at 844×390 on the GPU path (SwiftShader here).
   G1_TAG=before|after picks the file prefix; G1_ONLY limits the spots (comma list). */
const TAG = process.env.G1_TAG ?? 'after';
const SPOTS = (process.env.G1_ONLY ?? 'camp,forest,lake,village,hill').split(',');
const TIMES: [string, number][] = [
  ['day', 0.38],
  ['sunset', 0.7],
  ['night', 0.02],
];

test(`G1 ${TAG}: five spots x day/sunset/night + rain`, async () => {
  test.setTimeout(900_000);
  const { page, browser } = await launch({ width: 844, height: 390 }, '?gpu=1&q=medium');
  await page.evaluate(() => {
    (window as any).__tf.command({ type: 'setQuality', q: 'medium' });
  });
  await page.waitForTimeout(6000);
  for (const spot of SPOTS) {
    await page.evaluate((s) => (window as any).__tf.shotSpot(s), spot);
    for (const [name, tod] of TIMES) {
      await page.evaluate((t) => {
        const st = (window as any).__tf.state;
        st.timeOfDay = t;
        st.weather = 'clear';
      }, tod);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `docs/shots/G1-${TAG}-${spot}-${name}.png` });
    }
  }
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.timeOfDay = 0.38;
    st.weather = 'rain';
    (window as any).__tf.weatherSnap();
  });
  for (const spot of ['camp', 'lake']) {
    if (!SPOTS.includes(spot)) continue;
    await page.evaluate((s) => (window as any).__tf.shotSpot(s), spot);
    await page.waitForTimeout(9000);
    await page.screenshot({ path: `docs/shots/G1-${TAG}-${spot}-rain.png` });
  }
  const info = await page.evaluate(() => (window as any).__tf.sceneInfo());
  expect(info.drawCalls).toBeGreaterThan(0);
  await browser.close();
});
