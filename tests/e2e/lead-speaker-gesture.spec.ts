import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** D-2b: while a quest line from a villager is on screen, that villager is the scene speaker (talk gesture + turns to the hero); it ends with the scene. */
test('quest line speaker gestures and is released', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf; tf.goVillageCenter('lakeside');
    const st = tf.state; st.quests = st.quests || { v: 1, done: {}, active: {}, flags: {}, claimed: {}, scenes: [] };
    st.quests.scenes = ['ch4_lightlamp'];
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfSpeaker()), { timeout: 20_000 }).not.toBeNull();
  const id = await page.evaluate(() => (window as any).__tfSpeaker());
  expect(await page.evaluate((i) => (window as any).__tf.state.npcs.some((n: any) => n.id === i), id)).toBe(true);
  await page.screenshot({ path: 'docs/shots/lead-speaker-gesture-956x440.png' });
  await page.evaluate(() => { (window as any).__tf.state.quests.scenes = []; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfSpeaker()), { timeout: 20_000 }).toBeNull();
  await browser.close();
});
