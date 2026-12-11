/* S-1bf19c5 — real client 956x440 on a PC (keyboard): the bow taken in hand shows once «Bow: hold F to draw …» in the top
   banner; taking it again does not repeat it; a touch player never gets it. */
import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function setup(page: Page) {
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
    localStorage.removeItem('tf-pc-ranged-hint-bow');
  });
  await page.waitForTimeout(400);
}
const hint = (page: Page) => page.evaluate(() => ({ ...(window as any).__tfB1.pcHint, banner: document.getElementById('b1DungeonBanner')?.textContent ?? '' }));
const hold = (page: Page, tool: string) => page.evaluate((t) => { const st = (window as any).__tf.state; st.hotbar[st.hotbarIndex] = t; }, tool);

test('S-1bf19c5: PC — the bow in hand shows how to shoot, once', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await setup(page);
  await page.keyboard.press('KeyC'); // a key: the player is on keyboard + mouse now
  await page.keyboard.press('KeyC');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.input)).toBe('kbm');
  const s0 = (await hint(page)).shown;
  await hold(page, 'bow');
  await expect.poll(async () => (await hint(page)).shown, { timeout: 10_000 }).toBe(s0 + 1);
  const h = await hint(page);
  console.log('hint', JSON.stringify(h));
  expect(h.last).toMatch(/^(Bow: hold F to draw|Лук: зажми F — натяг)/);
  await expect.poll(async () => (await hint(page)).banner, { timeout: 5_000 }).toContain(h.last.slice(0, 12));
  await page.screenshot({ path: 'docs/shots/pc-ranged-hint-956x440.png' });
  await hold(page, 'axe');
  await page.waitForTimeout(400);
  await hold(page, 'bow');
  await page.waitForTimeout(800);
  expect((await hint(page)).shown).toBe(s0 + 1); // once per device
  await browser.close();
});

test('S-1bf19c5: touch — no PC hint', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await setup(page);
  const jump = await centerOf(page, '[data-btn="jump"]');
  await touch(cdp, 'touchStart', [{ ...jump, id: 3 }]);
  await touch(cdp, 'touchEnd', []);
  const s0 = (await hint(page)).shown;
  await hold(page, 'bow');
  await page.waitForTimeout(1500);
  expect((await hint(page)).shown).toBe(s0);
  await browser.close();
});
