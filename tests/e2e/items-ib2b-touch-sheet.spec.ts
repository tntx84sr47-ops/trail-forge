import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-B2b at 956x440 touch: tapping a tool in the bag shows its stat sheet on the item card — level and gathering speed,
 * what the next level gives, condition at every grade; a gentle world shows no damage line.
 * Shot: docs/shots/items-ib2b-touch-sheet-956x440.png.
 */
test('I-B2b: the touch item card shows the tool stat sheet', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.toolLevels = { ...(st.toolLevels || {}), axe: 2 };
    st.inventory = [{ id: 'axe', qty: 1, uid: 'u-axe-ib2b', g: 2, dur: 60 }, { id: 'wood', qty: 10 }];
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForSelector('[data-inv="0"]', { timeout: 15_000 });
  await page.locator('[data-inv="0"]').tap();
  const sheet = page.locator('[data-items-sheet]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(/Level 2: speed ×[\d.]+/);
  await expect(sheet).toContainText(/Next level: ×[\d.]+ · \+\d+%/);
  await expect(sheet).toContainText(/Condition by quality: \d+ \/ \d+ \/ \d+ \/ \d+ \/ \d+/);
  await expect(sheet).not.toContainText(/damage/);
  await sheet.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ib2b-touch-sheet-956x440.png' });
  await browser.close();
});
