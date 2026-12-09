/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W67 (S-ed7de5e, S-fecb9e8) in the real client, world v2, child map: the «Finds n / N» counters cover no
 * village / camp / pool name and no ferry label (they join the W34 label boxes).
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w67-finds-boxes-956x440.png.
 */
const over = (a: number[], b: number[]) => a[0]! < b[2]! && a[2]! > b[0]! && a[1]! < b[3]! && a[3]! > b[1]!;

for (const kid of [true, false]) {
  test(`finds counters keep clear (${kid ? 'child' : 'adult'} map)`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
    await page.evaluate((k) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      if (k) tf.command({ type: 'setChildMode', on: true });
    }, kid);
    await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
    await page.waitForTimeout(800);
    const d = await page.evaluate(() => {
      const c = document.getElementById('mapV2Canvas')!;
      return {
        finds: JSON.parse(c.dataset.findBoxes || '[]') as number[][],
        labels: JSON.parse(c.dataset.labelBoxes || '[]') as number[][],
        ferry: JSON.parse(c.dataset.ferryBoxes || '[]') as number[][],
        moved: c.dataset.findsMoved,
      };
    });
    console.log('W67', kid, 'moved', d.moved, 'finds', JSON.stringify(d.finds));
    expect(d.finds.length).toBeGreaterThan(3);
    const others = d.labels.slice(0, d.labels.length - d.finds.length);
    for (const f of d.finds) {
      for (const l of others) expect(over(f, l), `${f} vs ${l}`).toBe(false);
      for (const fe of d.ferry) expect(over(f, fe), `${f} vs ferry ${fe}`).toBe(false);
      for (const g of d.finds) if (g !== f) expect(over(f, g)).toBe(false);
    }
    if (kid) await page.screenshot({ path: 'docs/shots/world-w67-finds-boxes-956x440.png' });
    await browser.close();
  });
}
