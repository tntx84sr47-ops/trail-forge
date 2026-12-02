import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

type Info = { heightFog?: number; shadowRadius?: number; fireGlow?: boolean; toneMapping?: number; drawCalls: number };
type Tf = { command: (c: unknown) => void; state: Record<string, any>; goCamp: () => void; sceneInfo: () => Info };
declare global {
  interface Window {
    __tf: Tf;
  }
}

const TAG = process.env.R5_TAG ?? 'after';
const TIMES: [string, number][] = [
  ['morning', 0.3],
  ['noon', 0.45],
  ['evening', 0.72],
  ['night', 0.97],
];

async function setup(quality: 'high' | 'low') {
  const { browser, page } = await launch({ width: 844, height: 390 }, '?gpu=1');
  await page.evaluate((q) => {
    window.__tf.command({ type: 'setQuality', q });
    for (const id of ['hud', 'tutorial', 'tfThought']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
    window.__tf.goCamp();
    window.__tf.state.weather = 'clear';
  }, quality);
  return { browser, page };
}

test('R5: lighting shots morning / noon / evening / night (GPU path, 844x390)', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await setup('high');
  await page.waitForTimeout(4000);
  for (const [name, t] of TIMES) {
    await page.evaluate((tod) => {
      window.__tf.state.timeOfDay = tod;
      window.__tf.command({ type: 'look', yaw: 3.1, pitch: -0.04 });
    }, t);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: path.resolve(`docs/shots/R5-${TAG}-${name}-land.png`) });
  }
  await browser.close();
});

test('R5: atmosphere on at High, fully off on Low', async () => {
  test.skip(TAG !== 'after', 'only meaningful with the new code');
  test.setTimeout(180_000);
  const { browser, page } = await setup('high');
  await page.evaluate(() => (window.__tf.state.timeOfDay = 0.69));
  await page.waitForTimeout(2500);
  const hi = await page.evaluate(() => window.__tf.sceneInfo());
  expect(hi.heightFog).toBe(1);
  expect(hi.fireGlow).toBe(true);
  expect(hi.toneMapping).toBe(4);
  expect(hi.shadowRadius).toBeGreaterThan(3);

  await page.evaluate(() => window.__tf.command({ type: 'setQuality', q: 'low' }));
  await page.waitForTimeout(2500);
  const lo = await page.evaluate(() => window.__tf.sceneInfo());
  expect(lo.heightFog).toBe(0);
  expect(lo.fireGlow).toBe(false);
  expect(lo.shadowRadius).toBeLessThanOrEqual(2.5);
  expect(lo.drawCalls).toBeLessThanOrEqual(150);
  await page.screenshot({ path: path.resolve('docs/shots/R5-low-evening-land.png') });
  await browser.close();
});
