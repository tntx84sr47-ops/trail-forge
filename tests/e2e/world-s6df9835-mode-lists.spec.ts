/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * S-6df9835: one «shown in this mode» rule (shared/mode-items.ts). In a Family world a crossbow and broadhead arrows in
 * the bag stay in the bag (never deleted) but no list offers them: setHotbarItem is refused with the family-safe toast,
 * the hotbar never draws them, and the craft menu has no crossbow / broadhead tiles. A Hardcore world offers them.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-s6df9835-family-craft-956x440.png
 */
test('S-6df9835: Family hides Hardcore-only items in every list; Hardcore shows them', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = true;
    st.inventory.push({ id: 'crossbow', qty: 1 }, { id: 'arrow', qty: 6 });
  });
  const tryHotbar = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.command({ type: 'setHotbarItem', slot: 5, itemId: 'crossbow' });
      return tf.state.hotbar[5];
    });
  expect(await tryHotbar(), 'Family: crossbow is refused for the hotbar').not.toBe('crossbow');
  const bag = await page.evaluate(() => (window as any).__tf.state.inventory.filter((r: any) => r.id === 'crossbow' || r.id === 'arrow').length);
  expect(bag, 'still in the bag, never deleted').toBe(2);

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForSelector('[data-rid]', { timeout: 20_000 });
  const famTiles = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-rid]')].map((e) => e.dataset.rid));
  expect(famTiles).not.toContain('craft_crossbow');
  expect(famTiles).not.toContain('craft_arrow');
  expect(famTiles.length).toBeGreaterThan(3);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-s6df9835-family-craft-956x440.png' });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));

  // Hardcore (adult unlock, Family off): the same items are offered again
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  expect(await tryHotbar(), 'Hardcore: crossbow may go in the hotbar').toBe('crossbow');
  await browser.close();
});
