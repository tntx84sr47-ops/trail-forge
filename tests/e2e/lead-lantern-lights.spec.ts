import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* LEAD S-6376c66: at night on High the lanterns near the camera get real light (pool of 2), Ultra 4, Medium / Low none.
   956x440, ?gpu=1 (SwiftShader). Emulation only: the look on a real iPhone GPU is not checked here. */
/* eslint-disable @typescript-eslint/no-explicit-any */
test('LEAD lantern lights: High 2 lit at night, Ultra 4, Medium 0, day 0 @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&jac=0');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  const probe = () => page.evaluate(() => (window as any).__tfLanternLights?.());
  const set = async (q: string, tod: number) => {
    await page.evaluate(([q, tod]) => { const tf = (window as any).__tf; tf.command({ type: 'setQuality', q }); tf.state.timeOfDay = tod; tf.state.timeScale = 0; }, [q, tod] as const);
    await page.waitForTimeout(4500); // one scan (3 s) + fade in
  };
  await set('high', 0.92);
  const hi = await probe();
  console.log('high night', JSON.stringify(hi));
  expect(hi.n).toBe(2);
  expect(hi.srcs).toBeGreaterThan(0);
  expect(hi.lit).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: 'docs/shots/lead-lantern-high-night-956x440.png' });
  await set('ultra', 0.92);
  const ul = await probe();
  console.log('ultra night', JSON.stringify(ul));
  expect(ul.n).toBe(4);
  await set('medium', 0.92);
  expect((await probe()).n).toBe(0);
  await page.screenshot({ path: 'docs/shots/lead-lantern-medium-night-956x440.png' });
  await set('high', 0.5);
  expect((await probe()).lit).toBe(0);
  await browser.close();
});
