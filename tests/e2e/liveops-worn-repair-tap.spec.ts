/* ==== LIVEOPS ==== S-d5c927f at 956x440, REAL touches: in a Family world a kid taps the worn bag with the «Нужен ремонт»
   tag → Repair opens with that bag selected, and the bag stays on. In Classic the same tap does what it always did
   (no Repair window). Shots: docs/shots/liveops-worn-repair-tap-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tapExactly } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function openWorn(page: Page, family: boolean) {
  await page.evaluate((family) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = family;
    st.equipment = { ...st.equipment, chest: 'hide_vest', bag: 'ranger_bag' };
    st.equipQ = { ...(st.equipQ || {}), chest: { g: 4, dur: 80 }, bag: { g: 2, dur: 0 } };
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  }, family);
  await expect.poll(() => page.evaluate(() => document.getElementById('hud')?.classList.contains('family'))).toBe(family);
  await page.locator('[data-inv-tab="gear"]').click();
  await page.waitForSelector('.gear-slot[data-gear="bag"] .it-ico.broken', { timeout: 10_000 });
}
const repairOn = (page: Page) => page.locator('.rp-row.on[data-rp-target="s:bag"]');

for (const lang of ['ru', 'en'] as const) {
  test(`S-d5c927f: Family — a tap on the broken worn bag opens Repair on it (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    try {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
      await openWorn(page, true);
      await page.locator('.gear-slot[data-gear="bag"]').scrollIntoViewIfNeeded();
      await tapExactly(page, cdp, '.gear-slot[data-gear="bag"]');
      await expect(repairOn(page)).toBeVisible({ timeout: 5_000 });
      expect(await page.evaluate(() => (window as any).__tf.state.equipment.bag)).toBe('ranger_bag'); // not taken off
      await page.waitForTimeout(400);
      await page.screenshot({ path: `docs/shots/liveops-worn-repair-tap-${lang}-956x440.png` });
      if (lang === 'en') {
        // a healthy worn piece keeps the old tap (no Repair window)
        await page.evaluate(() => (document.querySelector('[data-items-close]') as HTMLElement | null)?.click());
        await expect(repairOn(page)).toBeHidden(); // closing hides the overlay (its rows stay in the DOM)
        await page.locator('.gear-slot[data-gear="chest"]').scrollIntoViewIfNeeded();
        await tapExactly(page, cdp, '.gear-slot[data-gear="chest"]');
        await page.waitForTimeout(600);
        await expect(page.locator('.rp-row.on')).toBeHidden(); // no Repair window
      }
    } finally {
      await browser.close();
    }
  });
}

test('S-d5c927f: Classic — the same tap does not open Repair @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  try {
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    await openWorn(page, false);
    await page.locator('.gear-slot[data-gear="bag"]').scrollIntoViewIfNeeded();
    await tapExactly(page, cdp, '.gear-slot[data-gear="bag"]');
    await page.waitForTimeout(800);
    await expect(page.locator('.rp-row.on')).toBeHidden();
  } finally {
    await browser.close();
  }
});
