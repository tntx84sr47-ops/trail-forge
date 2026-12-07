/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD G3: `?fps=1` prints the phone-tier budget (draws/limit, tris/limit, tier) under the FPS meter, and a real camp frame at
 *  956x440 touch (= LITE tier) is inside the lite draw-call and triangle budget. fps is NOT asserted: SwiftShader is software GL. */
test('G3: ?fps=1 meter shows the LITE budget and the camp frame fits it', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?fps=1');
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
  });
  await page.waitForFunction(() => !!(window as any).__tfPerfVerdict, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const bud = document.querySelector('#fpsBig small.bud') as HTMLElement | null;
    const big = document.getElementById('fpsBig') as HTMLElement;
    const b = big.getBoundingClientRect();
    return { text: bud?.innerText ?? '', hidden: big.hidden, level: big.dataset.budget, verdict: (window as any).__tfPerfVerdict, box: [b.left, b.top, b.right, b.bottom] };
  });
  console.log('G3 meter:', r.text, '| level', r.level);
  expect(r.hidden).toBe(false);
  expect(r.text).toMatch(/^draws \d+\/150 · tris \d+k?\/200k · LITE( · OVER fps \d+\/30)?$/);
  expect(['good', 'warn', 'over']).toContain(r.level);
  // the camp frame must not blow the lite geometry budget (fps is ignored: software GL)
  expect(r.verdict.over.filter((x: string) => !x.startsWith('fps')), 'lite budget exceeded').toEqual([]);
  expect(r.box[2] <= 956 && r.box[3] <= 440, 'meter on screen').toBe(true);
  await page.screenshot({ path: 'docs/shots/g3/956x440-fps-budget.png' });
  await browser.close();
});
