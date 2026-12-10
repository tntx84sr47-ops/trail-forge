import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** STORY-SUBS L2 / D-2: the villager who speaks a quest line walks up to ~3 m from the hero, stands still (facing them) while the
 *  subtitle plays, and is free again (back to work) when the line is over. 956x440. */
test('quest speaker walks up, stands still, then goes back to work', async () => {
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
  const info = (i: string) => page.evaluate((nid) => {
    const st = (window as any).__tf.state; const n = st.npcs.find((x: any) => x.id === nid); const p = st.player.position;
    return { hold: n.hold ?? null, d: Math.hypot(n.x - p.x, n.z - p.z), x: n.x, z: n.z, anim: n.anim };
  }, i);
  // wiring: the scene's line asked its speaker to hold; the end of the scene releases it again
  await expect.poll(async () => (await info(id)).hold, { timeout: 20_000 }).not.toBeNull();
  await page.evaluate(() => { (window as any).__tf.state.quests.scenes = []; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfSpeaker()), { timeout: 20_000 }).toBeNull();
  await expect.poll(async () => (await info(id)).hold, { timeout: 60_000 }).toBeNull();
  // engine: a long explicit hold (software GL runs the sim far slower than the subtitle clock, so the scene itself ends before the walk does)
  await page.evaluate((i) => (window as any).__tf.command({ type: 'npcHold', id: i, seconds: 25 }), id);
  await expect.poll(async () => (await info(id)).d, { timeout: 120_000 }).toBeLessThanOrEqual(3.7);
  await page.waitForTimeout(400);
  const a = await info(id);
  await page.waitForTimeout(1200);
  const b = await info(id);
  expect(a.hold, 'still held').not.toBeNull();
  expect(Math.hypot(b.x - a.x, b.z - a.z), 'stands still').toBeLessThan(0.05);
  expect(b.anim).toBe('idle');
  await page.screenshot({ path: 'docs/shots/lead-speaker-walkup-956x440.png' });
  // released: free again, gets an errand
  await page.evaluate((i) => (window as any).__tf.command({ type: 'npcHold', id: i, seconds: 0 }), id);
  await expect.poll(async () => (await info(id)).hold, { timeout: 60_000 }).toBeNull();
  await browser.close();
});
