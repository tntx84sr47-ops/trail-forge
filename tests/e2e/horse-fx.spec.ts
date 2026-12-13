import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Close side view of the coat. The horse stays on the ground (no lift) so the body reads. */
async function frameHorse(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as any;
    const tf = w.__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'setQuality', q: 'high' });
    tf.command({ type: 'callHorse' });
    const arm = () => {
      const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      if (!hr) return false;
      const x = 8, z = -12;
      const ground = tf.game.heightAt(x, z);
      hr.x = x; hr.z = z; hr.y = ground; hr.yaw = 0; hr.summoned = true; hr.follow = 'stay'; hr.mounted = false;
      const p = tf.state.player;
      p.position.x = x - 3; p.position.z = z; p.position.y = ground + 1.6; p.yaw = 0;
      tf.camAt([x + 2.4, ground + 1.85, z + 0.15], [x + 0.2, ground + 1.45, z]);
      return true;
    };
    if (!arm()) {
      const wait = setInterval(() => { if (arm()) clearInterval(wait); }, 200);
    }
  });
}

test('horse coat before the fx', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=near&horsefx=0');
  try {
    await frameHorse(page);
    await page.waitForTimeout(2500);
    const stats = await page.evaluate(() => ({
      anatomy: (window as any).__tfHorseAnatomy,
      fx: (window as any).__tfHorseFx,
    }));
    console.log('fx off', JSON.stringify(stats));
    expect(stats.anatomy?.tris ?? 0).toBeGreaterThan(10000);
    await page.screenshot({ path: 'docs/shots/horse-fx-before-956x440.png' });
  } finally { await browser.close(); }
});

test('horse coat, face and hair with fx', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=near');
  try {
    await frameHorse(page);
    await page.waitForTimeout(2500);
    const stats = await page.evaluate(() => ({
      anatomy: (window as any).__tfHorseAnatomy,
      fx: (window as any).__tfHorseFx,
    }));
    console.log('fx on', JSON.stringify(stats));
    expect(stats.fx?.sheen ?? 0).toBeGreaterThan(0);
    expect(stats.fx?.faceTris ?? 0).toBeGreaterThan(20);
    expect(stats.anatomy?.batches ?? 0).toBeLessThan(6);
    await page.screenshot({ path: 'docs/shots/horse-fx-after-956x440.png' });
  } finally { await browser.close(); }
});
