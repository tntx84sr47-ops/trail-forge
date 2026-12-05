import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS I5: quality rolled out beyond the first slice. In the real client a hide vest (clothes, rolled out in I5) is crafted
 * as a unique graded item with grade-scaled durability and the grade toast shows. Chromium at 956x440 with touch; not a
 * physical iPhone.
 */
test('I5: a hide vest is crafted with a quality grade', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    for (const id of ['hide', 'fiber']) {
      const row = st.inventory.find((x: any) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (row) row.qty += 30;
      else st.inventory.push({ id, qty: 30 });
    }
    tf.command({ type: 'craft', recipeId: 'craft_hide_vest' });
    const v = st.inventory.filter((x: any) => x.id === 'hide_vest' && x.uid !== undefined);
    return v.map((x: any) => ({ g: x.g, dur: x.dur, uid: !!x.uid }));
  });
  console.log('I5 vest', JSON.stringify(r));
  expect(r.length).toBeGreaterThan(0);
  expect(typeof r[0]!.g).toBe('number');
  expect(r[0]!.dur).toBeGreaterThanOrEqual(100);
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/Crafted: .* grade|Создано: .* качество/.test(text)).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-i5-vest-graded-956x440.png' });
  await browser.close();
});
