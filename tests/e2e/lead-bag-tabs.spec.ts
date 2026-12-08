import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** GEAR-UX Backpack window: two tabs (Items = the bag grid first, Worn = paper doll + hand slots), one ✕, no clothing strip, no footer Close. */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`Backpack tabs: bag first, Worn on tap, one close, no strip @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(120_000);
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const t = (window as any).__tf;
      if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
      if (t.state.story) t.state.story.card = null;
      t.command({ type: 'setQuality', q: 'low' });
      t.command({ type: 'openPanel', panel: 'inventory' });
    });
    await page.waitForSelector('#panel .inv-tabs');
    await settled(page, '#panel .inv-tabs');
    const view = () =>
      page.evaluate(() => {
        const pn = document.getElementById('panel')!;
        const sc = (pn.querySelector('.pn-scroll') ?? pn) as HTMLElement;
        const r = sc.getBoundingClientRect();
        const inside = (e: Element) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1; };
        const vis = (s: string) => [...pn.querySelectorAll(s)].filter((e) => (e as HTMLElement).offsetParent !== null);
        const tabs = [...pn.querySelectorAll('[data-inv-tab]')].map((e) => Math.round(e.getBoundingClientRect().height));
        const foot = pn.querySelector('.pn-foot') as HTMLElement | null;
        const strip = document.getElementById('tf-gear');
        return {
          cellsInside: vis('[data-inv]').filter(inside).length,
          doll: vis('.eq-doll').length,
          slotsInside: vis('[data-gear], [data-ld]').filter(inside).length,
          tabs,
          selected: pn.querySelector('[data-inv-tab][aria-selected="true"]')?.getAttribute('data-inv-tab'),
          footShown: !!foot && getComputedStyle(foot).display !== 'none',
          closeBtns: vis('[data-x]').length,
          strip: !!strip && !strip.hidden && getComputedStyle(strip).display !== 'none',
          panelBottom: Math.round(pn.getBoundingClientRect().bottom),
        };
      });

    let v = await view();
    expect(v.selected).toBe('items');
    expect(v.cellsInside, 'bag cells above the fold on the default tab').toBeGreaterThanOrEqual(4);
    expect(v.doll).toBe(0);
    expect(v.footShown, 'no footer Close: the header ✕ is the one close control').toBe(false);
    expect(v.closeBtns).toBe(1);
    expect(v.strip, 'the clothing strip repeats the Worn tab: hidden while the bag is open').toBe(false);
    expect(Math.min(...v.tabs)).toBeGreaterThanOrEqual(44);
    expect(v.panelBottom).toBeLessThanOrEqual(vp.height + 0.5);
    await page.screenshot({ path: `docs/shots/lead-bag-tabs-items-${vp.width}x${vp.height}.png` });

    // a real finger on the Worn tab
    await tap(cdp, await centerOf(page, '[data-inv-tab="gear"]'), 90);
    await page.waitForSelector('#panel .eq-doll');
    await settled(page, '#panel .eq-doll');
    v = await view();
    expect(v.selected).toBe('gear');
    expect(v.doll).toBe(1);
    expect(v.cellsInside).toBe(0);
    expect(v.slotsInside, '6 clothing + 6 hand slots').toBeGreaterThanOrEqual(10);
    await page.screenshot({ path: `docs/shots/lead-bag-tabs-worn-${vp.width}x${vp.height}.png` });

    // and back; the single ✕ closes the window
    await tap(cdp, await centerOf(page, '[data-inv-tab="items"]'), 90);
    await page.waitForSelector('#panel [data-inv]');
    expect((await view()).selected).toBe('items');
    await tap(cdp, await centerOf(page, '#panel .pn-x'), 90);
    await page.waitForFunction(() => (window as any).__tf.state.panel === null, null, { timeout: 15_000 });
    await browser.close();
  });
}
