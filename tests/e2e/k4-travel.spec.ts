import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

test('K4: signpost in camp → real taps open the window, travel to a visited village; distances in metres on markers', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  const posts = await page.evaluate(() => (window as any).__tf.signposts());
  expect(posts.length).toBeGreaterThanOrEqual(2);
  const [camp, village] = posts;

  // walk "to" the village once: it opens
  await page.evaluate((v) => {
    const st = (window as any).__tf.game.state;
    st.player.position.x = v.x;
    st.player.position.z = v.z;
  }, village);
  await page.waitForFunction((id) => (window as any).__tf.game.state.discovered.includes(id), village.id, { timeout: 20_000 });

  // back at the camp sign, facing it
  await page.evaluate(([c]) => {
    const tf = (window as any).__tf;
    const st = tf.game.state;
    st.player.position.x = c.x - 3.5;
    st.player.position.z = c.z - 0.5;
    const yaw = Math.atan2(c.x - st.player.position.x, c.z - st.player.position.z);
    st.player.yaw = yaw;
    tf.command({ type: 'look', yaw, pitch: -0.05 });
  }, [camp]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/K4-signpost-land.png' });
  await page.evaluate((c) => {
    const st = (window as any).__tf.game.state;
    st.player.position.x = c.x - 1.8;
    st.player.position.z = c.z - 0.3;
  }, camp);
  await page.waitForTimeout(600);

  await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
  await page.waitForSelector('[data-travel]', { timeout: 10_000 });
  const rows = await page.evaluate(() => [...document.querySelectorAll('.travel-row')].map((e) => e.textContent));
  expect(rows.some((r) => /\d+\s*(m|м)/.test(r ?? '')), JSON.stringify(rows)).toBe(true);
  await page.screenshot({ path: 'docs/shots/K4-travel-land.png' });

  await tap(cdp, await centerOf(page, `[data-travel="${village.id}"]`), 80);
  await page.waitForFunction((v) => {
    const p = (window as any).__tf.game.state.player.position;
    return Math.hypot(p.x - v.x, p.z - v.z) < 6;
  }, village, { timeout: 10_000 });
  expect(await page.evaluate(() => (window as any).__tf.game.state.panel)).toBeNull();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/K4-arrived-land.png' });
  await browser.close();
});
