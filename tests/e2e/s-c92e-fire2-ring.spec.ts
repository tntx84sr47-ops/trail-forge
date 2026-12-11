/* S-c92eff7 — real client 956x440: the reload / draw ring is on the left-thumb Fire (fire2) as well as the right Fire, same
   colour and fill: the bow drawn with fire2 held shows the draw ring on both; the net's reload shows amber on both and ends with
   the warm-white flash on both. */
import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function setup(page: Page, tool: string) {
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate((tool) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    st.hotbar[st.hotbarIndex] = tool;
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  }, tool);
  await page.waitForTimeout(500);
}
const rings = (page: Page) => page.evaluate(() => {
  const r = (b: string) => { const el = document.querySelector(`[data-btn="${b}"] .tf-fire-ring`) as HTMLElement | null; return el ? { shown: el.style.display !== 'none', bg: el.style.background, w: el.dataset.w ?? '' } : null; };
  return { fire: r('fire'), fire2: r('fire2'), f2visible: !(document.querySelector('[data-btn="fire2"]') as HTMLElement).hidden, rings: (window as any).__tfB1.fire.rings as number };
});

test('S-c92eff7: the bow drawn with the left Fire shows the ring on both Fire orbs', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await setup(page, 'bow');
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire2"]') as HTMLElement).hidden, null, { timeout: 5_000 });
  const f2 = await centerOf(page, '[data-btn="fire2"]');
  await touch(cdp, 'touchStart', [{ ...f2, id: 5 }]);
  await expect.poll(async () => (await rings(page)).fire2?.shown, { timeout: 10_000, intervals: [50] }).toBe(true);
  await page.waitForTimeout(400);
  const r = await rings(page);
  console.log('draw', JSON.stringify(r));
  await page.screenshot({ path: 'docs/shots/fire2-ring-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  expect(r.rings).toBe(2);
  expect(r.fire2!.shown).toBe(true);
  expect(r.fire2!.bg).toBe(r.fire!.bg);
  await browser.close();
});

test('S-c92eff7: the net reload — amber then the ready flash on both orbs', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await setup(page, 'net_gun');
  const f0 = await page.evaluate(() => (window as any).__tfB1.readyFlash.flashes as number);
  await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'aim', on: true }); tf.command({ type: 'fire' }); tf.command({ type: 'aim', on: false }); });
  await expect.poll(async () => (await rings(page)).fire2?.bg ?? '', { timeout: 10_000, intervals: [30] }).toContain('rgb(255, 179, 71)');
  const mid = await rings(page);
  expect(mid.fire!.bg).toBe(mid.fire2!.bg);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.readyFlash.flashes as number), { timeout: 20_000, intervals: [20] }).toBe(f0 + 1);
  const fl = await rings(page);
  console.log('flash', JSON.stringify(fl));
  expect(fl.fire2!.bg).toContain('rgb(255, 248, 236)');
  expect(fl.fire2!.w).toBe('7');
  await expect.poll(async () => (await rings(page)).fire2?.shown, { timeout: 10_000 }).toBe(false);
  await browser.close();
});
