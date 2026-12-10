/* COMBAT RANGED-1 R2 — the short bow (956x440, touch, Family = blunt arrows). A finger holds Fire: the bow draws, held
   past full draw it steadies (string turns warm white); the shot is taken while steady; the finger lifts: an arrow flies
   and sticks in the ground (C-B2c). `bow` is not an ITEMS item yet, so the spec puts it in the hotbar directly.
   Shot: docs/shots/r2-bow-steady-956x440.png. */
import { test, expect } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('R2: hold Fire = draw + steady, release = the arrow flies and sticks (Family, blunt)', async () => {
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
    st.hotbar[3] = 'bow';
    st.hotbarIndex = 3;
    st.activeSlot = 3;
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.25 });
  });
  await page.waitForTimeout(600);
  (await page.$('[data-q1="skip"]'))?.click().catch(() => {});
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 5_000 });
  const fire = await centerOf(page, '[data-btn="fire"]');
  const before = await page.evaluate(() => (window as any).__tf.state.projectiles.map((p: any) => p.id) as string[]);
  const stuck0 = await page.evaluate(() => (window as any).__tfB1.shots.ground as number);
  await touch(cdp, 'touchStart', [{ ...fire, id: 7 }]);
  let s: any = null;
  for (let i = 0; i < 80; i++) {
    await page.waitForTimeout(100);
    s = await page.evaluate(() => ({ ...(window as any).__tfB1.sling }));
    if (s.d >= 1 && s.steady < 0.6) break;
  }
  await page.screenshot({ path: 'docs/shots/r2-bow-steady-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(150);
  const after = await page.evaluate((ids) => {
    const st = (window as any).__tf.state;
    const pr = st.projectiles.find((p: any) => !ids.includes(p.id));
    return { pr: pr ? { tool: pr.tool, pw: pr.pw, v: Math.hypot(pr.vx, pr.vy, pr.vz) } : null, stats: (window as any).__tfB1.sling };
  }, before);
  let stuck = stuck0;
  for (let i = 0; i < 160 && stuck === stuck0; i++) { // 24 s: in a software-GL run the sim advances slowly in wall time
    await page.waitForTimeout(150);
    stuck = await page.evaluate(() => (window as any).__tfB1.shots.ground as number);
  }
  console.log('R2 bow', { drawing: s, after, stuck: stuck - stuck0 });
  expect(s.drawing).toBe(true);
  expect(s.d).toBe(1);
  expect(s.steady).toBeLessThan(0.75);
  expect(after.stats.looses).toBeGreaterThanOrEqual(1);
  expect(after.pr?.tool).toBe('bow');
  expect(after.pr!.v).toBeGreaterThan(30);
  expect(stuck - stuck0, 'the arrow sticks in the ground').toBeGreaterThanOrEqual(1);
  await browser.close();
});
