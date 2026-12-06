import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS RANGED-1 R-I2 at 956x440 (SwiftShader: layout only, no phone claim): the skills panel shows the marksman card
 * (sling + bow); with a free point a real tap on its + raises the rank, the description shows the bonus, and the card
 * is reachable inside the scrolled panel. RU and EN.
 */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('R-I2: marksman card in the skills panel, + spends a point (956x440, EN + RU)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.vitals.level = 4; // 3 free points
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    tf.command({ type: 'openPanel', panel: 'skills' });
  });
  const card = page.locator('#panel [data-branch="marksman"]');
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();
  await expect(card).toContainText('Marksman');
  await card.locator('[data-skill="marksman"]').click();
  await expect
    .poll(() => page.evaluate(() => { const st = (window as unknown as { __tf: TF }).__tf.state; return st.skills[st.player.id].marksman ?? 0; }))
    .toBe(1);
  await expect(page.locator('#panel [data-branch="marksman"] .skill-pips i.on')).toHaveCount(1);
  await expect(page.locator('#panel [data-branch="marksman"]')).toContainText('+5 %');
  await page.locator('#panel [data-branch="marksman"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ri2-marksman-en-956x440.png' });

  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await page.locator('[data-act="lang"]').click();
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'skills' }));
  await page.locator('#panel [data-branch="marksman"]').scrollIntoViewIfNeeded();
  await expect(page.locator('#panel [data-branch="marksman"]')).toContainText('Меткий стрелок');
  await page.screenshot({ path: 'docs/shots/items-ri2-marksman-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
