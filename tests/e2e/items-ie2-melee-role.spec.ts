import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-E2 at 956x440 touch: in a Hardcore world the item card of a melee tool names its swing role (COMBAT weapon-roles)
 * with what it does; a gentle world shows no role line. Shots: docs/shots/items-ie2-melee-role-{en,ru}-956x440.png.
 */
test('I-E2: the touch item card names the melee role in Hardcore only', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const open = async (hardcore: boolean) => {
    await page.evaluate((hc) => {
      const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      st.familyMode = false;
      st.parental = { ...(st.parental || {}), hardcoreUnlocked: hc };
      st.inventory = [{ id: 'hammer', qty: 1, uid: 'u-ham-ie2', g: 2, dur: 60 }, { id: 'wood', qty: 10 }];
      tf.command({ type: 'closePanel' });
      tf.command({ type: 'openPanel', panel: 'inventory' });
    }, hardcore);
    await page.waitForSelector('[data-inv="0"]', { timeout: 15_000 });
    await page.locator('[data-inv="1"]').tap(); // select another row first: a tap on the selected row deselects it
    await page.locator('[data-inv="0"]').tap();
    const sheet = page.locator('[data-items-sheet]');
    await expect(sheet).toBeVisible();
    return sheet;
  };
  let sheet = await open(false);
  await expect(sheet).not.toContainText(/Swing:/);
  sheet = await open(true);
  await expect(sheet).toContainText(/Swing: stun · arc \d+°/);
  await expect(sheet).toContainText(/Knocks out a wind-up/);
  await sheet.evaluate((e) => e.scrollIntoView({ block: 'end' }));
  await page.screenshot({ path: 'docs/shots/items-ie2-melee-role-en-956x440.png' });
  // the language chip is hidden in this setup (open window / Hardcore chrome): fire the same button's handler directly —
  // this spec checks the card text, the chip itself is covered by the HUD specs
  await page.evaluate(() => (document.querySelector('[data-act="lang"]') as HTMLButtonElement).click());
  await expect(page.locator('[data-act="lang"]')).toHaveText('RU');
  sheet = await open(true);
  await expect(sheet).toContainText(/Удар: оглушающий/);
  await sheet.evaluate((e) => e.scrollIntoView({ block: 'end' }));
  await page.screenshot({ path: 'docs/shots/items-ie2-melee-role-ru-956x440.png' });
  await browser.close();
});
