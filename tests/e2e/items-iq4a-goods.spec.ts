import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS IQ4a at 956x440 (SwiftShader: layout only, no phone claim): the exchange lists all 14 catalog goods in ONE
 * swipeable row (full and LITE windows); swiping it and tapping charcoal (the last good) with a real CDP tap selects it,
 * and the book shows caravan asks and bids for it.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center', inline: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const rowBox = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector('.tf-book-goods') as HTMLElement | null;
    if (!r) return null;
    const b = [...r.querySelectorAll('button')];
    return { n: b.length, h: r.getBoundingClientRect().height, sw: r.scrollWidth, cw: r.clientWidth, tops: new Set(b.map((x) => Math.round(x.getBoundingClientRect().top))).size };
  });

for (const tier of ['full', 'lite'] as const) {
  test(`IQ4a: 14 exchange goods in one swipeable row (${tier}, 956x440)`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(VP);
    await page.evaluate((t) => localStorage.setItem('tf.uiTier', t), tier);
    const hub = await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const tf = (window as unknown as { __tf: TF }).__tf;
      const st = tf.state;
      if (st.story) st.story.card = null;
      for (let i = 0; i < 70; i++) tf.game.tick(1);
      const hubId: string = Object.keys(st.market?.book?.car ?? {})[0] ?? st.villages[0].id;
      const v = st.villages.find((x: { id: string }) => x.id === hubId);
      st.player.position.x = v.center.x;
      st.player.position.z = v.center.z;
      st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
      st.coins = 400;
      return hubId;
    });
    await page.waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 });
    await tapSel(page, cdp, '#tf-book-chip');
    await page.waitForSelector('.tf-book-goods button', { timeout: 15_000 });
    const box = (await rowBox(page))!;
    expect(box.n).toBe(15); // 14 goods (IP5: + flour, bread, brick, scrap) + IQ4b ⚔ Gear
    expect(box.tops).toBe(1); // one line, not wrapped
    expect(box.sw).toBeGreaterThan(box.cw); // it scrolls sideways
    await tapSel(page, cdp, '[data-bk="item"][data-id="charcoal"]');
    await expect(page.locator('[data-bk="item"][data-id="charcoal"]')).toHaveClass(/on/);
    const depth = await page.evaluate((h) => {
      const o = ((window as unknown as { __tf: TF }).__tf.state.market.book.orders as { v: string; item: string; side: string }[]).filter((x) => x.v === h && x.item === 'charcoal');
      return { asks: o.filter((x) => x.side === 'sell').length, bids: o.filter((x) => x.side === 'buy').length };
    }, hub);
    expect(depth.asks).toBeGreaterThan(0);
    expect(depth.bids).toBeGreaterThan(0);
    await page.evaluate(() => (document.querySelector('[data-bk="item"][data-id="charcoal"]') as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'center' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/shots/items-iq4a-goods-${tier}-956x440.png` });
    await browser.close();
  });
}
