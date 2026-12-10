/* S-a6f7513 — real client 956x440 touch, Classic: a finger holds Fire with the sling in hand; after the short draw the
   ring on the Fire orb keeps filling with the spin power (pale gold / warm white in the perfect window). Lifting the
   finger throws and the ring goes. Shot: docs/shots/fire-spin-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function waitGame(page: Page, sec: number) {
  const t0 = await page.evaluate(() => ((window as any).__tf.state.simTime ?? 0) as number);
  await page.waitForFunction((t) => ((window as any).__tf.state.simTime ?? 0) >= t, t0 + sec, { timeout: 60_000, polling: 50 });
}

test('S-a6f7513: the sling spin power shows on the Fire ring', async () => {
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
    st.inventory.push({ id: 'stone', qty: 30 });
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 5, itemId: 'sling' });
    tf.command({ type: 'hotbar', slot: 5 });
    tf.command({ type: 'look', yaw: 0.4, pitch: -0.05 });
  });
  const fire = await centerOf(page, '[data-btn="fire"]');
  const ring = () => page.evaluate(() => {
    const el = document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement | null;
    return { spin: (window as any).__tfB1.fire.spin as number, shown: !!el && el.style.display !== 'none', bg: el?.style.background ?? '' };
  });
  await touch(cdp, 'touchStart', [{ ...fire, id: 1 }]);
  await waitGame(page, 0.75); // past the 0.4 s draw: now the spin
  await expect.poll(async () => (await ring()).spin, { timeout: 20_000 }).toBeGreaterThan(0);
  const r1 = await ring();
  console.log('spin ring', JSON.stringify(r1));
  expect(r1.shown).toBe(true);
  expect(r1.bg).toMatch(/rgb\(255, 217, 138\)|#ffd98a|rgb\(255, 248, 236\)|#fff8ec/);
  await waitGame(page, 0.5);
  const r2 = await ring();
  expect(r2.spin).toBeGreaterThanOrEqual(r1.spin); // the spin builds while held
  await page.screenshot({ path: 'docs/shots/fire-spin-956x440.png' });
  const throws0 = await page.evaluate(() => (window as any).__tfB1.sling.throws);
  await touch(cdp, 'touchEnd', [{ ...fire, id: 1 }]);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.sling.throws), { timeout: 10_000 }).toBeGreaterThan(throws0);
  await expect.poll(async () => (await ring()).spin, { timeout: 10_000 }).toBe(-1);
  await browser.close();
});
