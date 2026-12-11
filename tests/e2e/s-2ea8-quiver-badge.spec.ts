/* S-2ea8414 — real client 956x440, Classic: the bow's hotbar cell shows the blunt-arrow count, a loosed arrow takes it down by
   one, 0 turns the badge red; Family shows no badge (arrows are free). */
import { test, expect } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-2ea8414: the ammo count on the bow cell', async () => {
  test.setTimeout(120_000);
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
    st.timeOfDay = 0.45;
    st.inventory = st.inventory.filter((r: any) => r.id !== 'blunt_arrow');
    st.inventory.push({ id: 'bow', qty: 1 }, { id: 'blunt_arrow', qty: 3 });
    st.hotbar[st.hotbarIndex] = 'bow';
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  });
  const badge = () => page.evaluate(() => {
    const st = (window as any).__tf.state;
    const el = document.querySelector(`#hotbar .hb[data-h="${st.hotbarIndex}"] .tf-quiver`) as HTMLElement | null;
    return el ? { t: el.textContent, bg: el.style.background } : null;
  });
  await expect.poll(async () => (await badge())?.t, { timeout: 10_000 }).toBe('3');
  await page.screenshot({ path: 'docs/shots/quiver-badge-956x440.png' });
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 5_000 });
  const fire = await centerOf(page, '[data-btn="fire"]');
  for (let i = 0; i < 3; i++) {
    const n0 = await page.evaluate(() => (window as any).__tfB1.sling.looses as number);
    await touch(cdp, 'touchStart', [{ ...fire, id: 7 }]);
    await page.waitForFunction(() => (window as any).__tfB1.sling.d >= 1, null, { timeout: 20_000 });
    await touch(cdp, 'touchEnd', []);
    await page.waitForFunction((n) => (window as any).__tfB1.sling.looses > n, n0, { timeout: 10_000 });
    await expect.poll(async () => (await badge())?.t, { timeout: 10_000 }).toBe(String(2 - i));
    await page.waitForTimeout(2500); // reload
  }
  expect((await badge())!.bg).toContain('rgba(200, 50, 40');
  await page.evaluate(() => { (window as any).__tf.state.familyMode = true; });
  await expect.poll(async () => await badge(), { timeout: 10_000 }).toBeNull();
  await browser.close();
});
