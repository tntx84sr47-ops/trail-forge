/* C-B3 (COMBAT) — ranged realism in the real client (956x440, real CDP tap on the Fire orb).
   Family + throwing net in a storm: the predicted arc (state.aimPath, projected by the HUD into #aimPath; the HUD keeps
   that SVG hidden, players see the centre dot) now ends on the centre dot (the solver corrects for gravity, net drag
   and wind), and the net lands where the arc ends.
   Shot: docs/shots/cb3-ballistics-<TF_TAG>-956x440.png (TF_TAG=before|after; numbers in the log). */
import { test, expect } from '@playwright/test';
import { launch, touch, centerOf, type Finger } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';

test('C-B3: in a storm the net arc ends on the reticle and the net lands at the arc end', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    st.weather = 'storm';
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    // open ground: no animals or foes on the ray
    st.animals.length = 0;
    if (!st.inventory.some((r: any) => r.id === 'net_gun')) st.inventory.push({ id: 'net_gun', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'net_gun' });
    tf.command({ type: 'hotbar', slot: 3 });
    st.player.yaw += Math.PI; // turn away from the camp tent: open ground ahead
    st.player.pitch = 0.32; // looks down: the dot sits on the ground well inside the net's ~22 m reach
    const seen: Record<string, { x: number; y: number; z: number }> = {};
    (window as any).__cb3 = seen;
    const f = () => {
      for (const p of st.projectiles) seen[p.id] = { x: p.x, y: p.y, z: p.z };
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForFunction(() => (window as any).__tf.state.aimPath.length > 3, null, { timeout: 10_000 });
  // finger 1 holds Aim (the HUD projects the arc only while aiming)
  const aim: Finger = { ...(await centerOf(page, '[data-btn="aim"]')), id: 1 };
  const fire: Finger = { ...(await centerOf(page, '[data-btn="fire"]')), id: 2 };
  await touch(cdp, 'touchStart', [aim]);
  await page.waitForFunction(() => !!document.querySelector('#aimPath polyline'), null, { timeout: 5_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/shots/cb3-ballistics-${TAG}-956x440.png` });
  const arc = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const pl = document.querySelector('#aimPath polyline');
    const pts = (pl?.getAttribute('points') ?? '').trim().split(/\s+/).map((s) => s.split(',').map(Number));
    const last = pts[pts.length - 1] ?? [NaN, NaN];
    const end = st.aimPath[st.aimPath.length - 1];
    const p = st.player.position;
    return { dist: Math.hypot(end.x - p.x, end.z - p.z), wind: st.wind as number, px: Math.hypot(last[0]! - innerWidth / 2, last[1]! - innerHeight / 2), end: { ...end } };
  });
  await touch(cdp, 'touchStart', [aim, fire]);
  await page.waitForTimeout(70);
  await touch(cdp, 'touchEnd', []);
  await page.waitForFunction(() => Object.keys((window as any).__cb3).length >= 1, null, { timeout: 5_000 });
  await page.waitForFunction(() => (window as any).__tf.state.projectiles.length === 0, null, { timeout: 8_000 });
  const land = await page.evaluate(() => Object.values((window as any).__cb3 as Record<string, { x: number; z: number }>)[0]!);
  const off = Math.hypot(land.x - arc.end.x, land.z - arc.end.z);
  console.log(`C-B3 ${TAG}: wind ${arc.wind.toFixed(2)}, arc end ${arc.dist.toFixed(1)} m ahead, arc end ${arc.px.toFixed(1)} px from the dot, net landed ${off.toFixed(2)} m from the arc end`);
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  expect(arc.wind).toBeGreaterThan(0.3);
  expect(arc.px, 'the arc ends on the centre dot').toBeLessThan(14);
  expect(off, 'the net lands where the arc ends').toBeLessThan(1.5);
  await browser.close();
});
