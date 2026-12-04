import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I3 (Grok G29 side finding): a bag with huge stacks of durable items (9999 axes, picks, sickles, hammers) used to explode
 * into one row per unit on the next tick (110016 rows, bag grid 2.4 M px tall). Now at most INSTANCE_CAP instances per item id,
 * the rest stays one plain stack. Real game in Chromium at 956x440 with touch; not a physical iPhone.
 */
test('I3: a bag with 9999-unit durable stacks stays small and opens', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.inventory = ['axe', 'pick', 'sickle', 'hammer', 'wood', 'stone'].map((id) => ({ id, qty: 9999 }));
  });
  const t0 = await page.evaluate(() => (window as any).__tf.state.simTime);
  await page.waitForFunction((t) => (window as any).__tf.state.simTime > t + 3, t0, { timeout: 120_000 }); // several item ticks (1/s sim)
  console.log('I3 simTime', t0, await page.evaluate(() => (window as any).__tf.state.simTime));
  const inv = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const units: Record<string, number> = {};
    for (const r of st.inventory) units[r.id] = (units[r.id] ?? 0) + (r.uid !== undefined ? 1 : r.qty);
    return { rows: st.inventory.length, units };
  });
  console.log('I3 bag', JSON.stringify(inv));
  expect(inv.rows).toBeLessThan(120);
  for (const id of ['axe', 'pick', 'sickle', 'hammer']) expect(inv.units[id]).toBeGreaterThanOrEqual(9999);
  await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
  await page.waitForTimeout(1500);
  const h = await page.evaluate(() => {
    const panel = document.querySelector('#panel:not([hidden])') as HTMLElement | null;
    return panel ? Math.max(...[panel, ...panel.querySelectorAll<HTMLElement>('*')].map((e) => e.scrollHeight)) : -1;
  });
  console.log('I3 bag scrollHeight', h);
  expect(h).toBeGreaterThan(0);
  expect(h).toBeLessThan(20_000);
  await page.screenshot({ path: 'docs/shots/items-i3-bag-9999-956x440.png' });
  await browser.close();
});
