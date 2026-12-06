/* COMBAT RANGED-1 R1 — hold Fire to spin the sling, release to throw (956x440, touch, Family).
   A finger holds the right Fire button: the cord loop spins over the head (slingStats.spinning, p grows), the shot is
   taken mid-spin; the finger lifts: one stone flies (projectile with `sling`), Family stones are free, no "family safe"
   refusal. Shot: docs/shots/r1-sling-spin-956x440.png. */
import { test, expect } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('R1: hold Fire = the sling spins, release = a stone flies (Family)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.inventory = st.inventory.filter((r: any) => r.id !== 'stone');
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.1 });
  });
  await page.waitForTimeout(500);
  (await page.$('[data-q1="skip"]'))?.click().catch(() => {});
  const fire = await centerOf(page, '[data-btn="fire"]');
  const before = await page.evaluate(() => (window as any).__tf.state.projectiles.map((p: any) => p.id) as string[]);
  await touch(cdp, 'touchStart', [{ ...fire, id: 7 }]);
  // spin until the charge is past half (game time runs slower than wall time under SwiftShader)
  let s: any = null;
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(100);
    s = await page.evaluate(() => ({ ...(window as any).__tfB1.sling, aiming: (window as any).__tf.state.player.aiming }));
    if (s.p > 0.6) break;
  }
  await page.screenshot({ path: 'docs/shots/r1-sling-spin-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(150);
  const after = await page.evaluate((ids) => {
    const st = (window as any).__tf.state;
    const pr = st.projectiles.find((p: any) => !ids.includes(p.id));
    return { pr: pr ? { sling: pr.sling, pw: pr.pw, v: Math.hypot(pr.vx, pr.vy, pr.vz) } : null, stats: (window as any).__tfB1.sling, aiming: st.player.aiming };
  }, before);
  console.log('R1 sling', { spinning: s, after });
  expect(s.spinning).toBe(true);
  expect(s.p).toBeGreaterThan(0.3);
  expect(after.stats.throws).toBeGreaterThanOrEqual(1);
  expect(after.aiming).toBe(false);
  expect(after.pr?.sling).toBe(1);
  expect(after.pr!.v).toBeGreaterThan(14);
  await browser.close();
});
