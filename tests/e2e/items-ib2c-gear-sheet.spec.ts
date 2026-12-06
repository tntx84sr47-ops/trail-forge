import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-B2c at 956x440 touch: tapping a wearable in the bag shows what it gives now and at every grade (armor, warmth…),
 * and a broken one says it gives nothing until repaired. Shot: docs/shots/items-ib2c-gear-sheet-956x440.png.
 */
test('I-B2c: the touch item card shows a wearable by grade', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.inventory = [{ id: 'hide_vest', qty: 1, uid: 'u-vest-ib2c', g: 4, dur: 80 }, { id: 'trail_boots', qty: 1, uid: 'u-boots-ib2c', g: 1, dur: 0 }];
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForSelector('[data-inv="0"]', { timeout: 15_000 });
  await page.locator('[data-inv="0"]').tap();
  const sheet = page.locator('[data-items-sheet]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(/Armor [\d.]+% \(by quality: 15 \/ [\d.]+ \/ [\d.]+ \/ [\d.]+ \/ [\d.]+\)/);
  await expect(sheet).toContainText(/Warmth \+[\d.]+/);
  await sheet.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ib2c-gear-sheet-956x440.png' });
  await page.locator('[data-inv="1"]').tap();
  await expect(page.locator('[data-items-sheet]')).toContainText(/Broken — gives nothing until repaired/);
  await expect(page.locator('[data-items-sheet]')).toContainText(/Armor 0%/);
  await browser.close();
});
