/* S-eda009a — real client 956x440 touch, Classic: a finger holds Fire with the bow in hand; the ring on the Fire orb
   fills with the full-draw fraction (light blue), then at full draw takes the bowstring's colour. Lifting the finger
   looses the arrow and the ring goes. Shot: docs/shots/fire-bow-draw-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function waitGame(page: Page, sec: number) {
  const t0 = await page.evaluate(() => ((window as any).__tf.state.simTime ?? 0) as number);
  await page.waitForFunction((t) => ((window as any).__tf.state.simTime ?? 0) >= t, t0 + sec, { timeout: 60_000, polling: 50 });
}

test('S-eda009a: the bow full-draw fraction shows on the Fire ring', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    tf.command({ type: 'setFamily', on: false });
    st.inventory.push({ id: 'arrow', qty: 30 });
    if (!st.inventory.some((r: any) => r.id === 'bow')) st.inventory.push({ id: 'bow', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 5, itemId: 'bow' });
    tf.command({ type: 'hotbar', slot: 5 });
    tf.command({ type: 'look', yaw: 0.4, pitch: -0.05 });
  });
  const fire = await centerOf(page, '[data-btn="fire"]');
  const ring = () => page.evaluate(() => {
    const el = document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement | null;
    return { spin: (window as any).__tfB1.fire.spin as number, shown: !!el && el.style.display !== 'none', bg: el?.style.background ?? '' };
  });
  await touch(cdp, 'touchStart', [{ ...fire, id: 1 }]);
  await expect.poll(async () => (await ring()).spin, { timeout: 20_000, intervals: [30] }).toBeGreaterThan(0);
  const r1 = await ring();
  console.log('draw ring', JSON.stringify(r1));
  expect(r1.shown).toBe(true);
  await waitGame(page, 1.3); // full draw (0.9 s at mastery 0) and steadying
  const r2 = await ring();
  console.log('full ring', JSON.stringify(r2));
  expect(r2.spin).toBe(1);
  expect(r2.bg).toMatch(/rgb\(255, 248, 236\)|rgb\(255, 217, 138\)/); // warm white / gold at full draw, not the drawing blue
  await page.screenshot({ path: 'docs/shots/fire-bow-draw-956x440.png' });
  const looses0 = await page.evaluate(() => (window as any).__tfB1.sling.looses);
  await touch(cdp, 'touchEnd', [{ ...fire, id: 1 }]);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.sling.looses), { timeout: 10_000 }).toBeGreaterThan(looses0);
  await expect.poll(async () => (await ring()).spin, { timeout: 10_000 }).toBe(-1);
  await browser.close();
});
