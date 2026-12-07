/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD: stand in a village and keep turning the camera for 25 s: the number of shown villagers may change only a few times
 *  (it used to follow the once-a-second draw-call reading and flicker). SwiftShader — counts are exact, speed is not a phone. */
test('village: shown villagers stay steady while the camera turns', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const v = st.villages[0];
    st.player.position.x = v.center.x + 9; st.player.position.z = v.center.z + 9;
    st.player.position.y = tf.heightAt(v.center.x + 9, v.center.z + 9) + 0.1;
  });
  await page.waitForFunction(() => (window as any).__tfWire?.probe().village.shown >= 1, null, { timeout: 60_000, polling: 500 }).catch(() => undefined);
  const samples: number[] = [];
  for (let i = 0; i < 50; i++) {
    await page.evaluate((a) => (window as any).__tf.command({ type: 'look', yaw: a }), i * 0.5).catch(() => undefined);
    samples.push(await page.evaluate(() => (window as any).__tfWire.probe().village.shown));
    await page.waitForTimeout(500);
  }
  let changes = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i] !== samples[i - 1]) changes++;
  console.log('shown samples', samples.join(','), 'changes', changes);
  expect(Math.max(...samples)).toBeGreaterThan(0);
  expect(changes).toBeLessThanOrEqual(6);
  expect(Math.min(...samples)).toBeGreaterThan(0); // never an empty village while the player stands in it
  await browser.close();
});
