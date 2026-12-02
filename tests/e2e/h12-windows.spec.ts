import { test, expect } from '@playwright/test';
import { launch, tap, touch, centerOf } from './helpers/touch';

const PANELS = [
  'pause', 'inventory', 'craft', 'build', 'blueprints', 'journal', 'album', 'report', 'whatsnew', 'chat',
  'parental', 'photo', 'science', 'controls', 'village', 'craftmap', 'hero',
] as const;
const CLOSERS = '.pn-x, .cm-close, [data-hdone], .dlg-x';

for (const vp of [{ width: 844, height: 390 }, { width: 932, height: 430 }]) {
  test(`H12: every window keeps ✕ and bottom buttons on screen and tappable ${vp.width}x${vp.height}`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(vp);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.goVillageCenter?.('lakeside');
      const st = tf.game.state;
      st.inventory = ['wood', 'stone', 'fiber', 'hide', 'scrap', 'meat', 'hammer', 'axe', 'pick'].map((id, i) => ({ id, qty: 3 + i }));
    });
    const report: string[] = [];
    for (const panel of PANELS) {
      await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), panel);
      await page.waitForTimeout(900);
      const geo = await page.evaluate((sel) => {
        const vis = (e: Element) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        const closers = [...document.querySelectorAll(sel)].filter(vis);
        const c = closers[0]?.getBoundingClientRect();
        const feet = [...document.querySelectorAll('.pn-foot button, .dlg-foot button, .hp-foot button')].filter(vis).map((e) => e.getBoundingClientRect());
        return {
          panel: (window as any).__tf.game.state.panel,
          closer: c ? { top: c.top, bottom: c.bottom, left: c.left, right: c.right, w: c.width, h: c.height } : null,
          feetBottom: feet.map((r) => r.bottom),
          vw: innerWidth, vh: innerHeight,
        };
      }, CLOSERS);
      expect(geo.panel, panel).toBe(panel);
      expect(geo.closer, `${panel}: ✕ exists`).not.toBeNull();
      expect(geo.closer!.top, `${panel}: ✕ top on screen`).toBeGreaterThanOrEqual(0);
      expect(geo.closer!.bottom, `${panel}: ✕ bottom on screen`).toBeLessThanOrEqual(geo.vh);
      expect(geo.closer!.right, `${panel}: ✕ right on screen`).toBeLessThanOrEqual(geo.vw);
      expect(geo.closer!.h, `${panel}: ✕ big enough`).toBeGreaterThanOrEqual(40);
      for (const b of geo.feetBottom) expect(b, `${panel}: footer button on screen ${JSON.stringify(geo)}`).toBeLessThanOrEqual(geo.vh);
      report.push(`${panel}: ok`);
      if (vp.width === 844 && ['inventory', 'craft', 'journal', 'build'].includes(panel)) await page.screenshot({ path: `docs/shots/H12-${panel}-land.png` });

      const sel = await page.evaluate((s) => {
        const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0)!;
        e.setAttribute('data-h12-close', '1');
        return '[data-h12-close]';
      }, CLOSERS);
      await tap(cdp, await centerOf(page, sel), 60);
      await page.waitForTimeout(250);
      const closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
      expect(closed === null || closed === undefined, `${panel}: real tap on ✕ closes (got ${closed})`).toBe(true);

      await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), panel);
      await page.waitForTimeout(900);
      const sel2 = await page.evaluate((s) => {
        const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0)!;
        e.setAttribute('data-h12-close', '1');
        return '[data-h12-close]';
      }, CLOSERS);
      const pt = await centerOf(page, sel2);
      // Both taps go out in one burst so they reach the page within a few ms (software GL is too slow for timed sleeps).
      const finger = [{ ...pt, id: 1 }];
      await Promise.all([
        touch(cdp, 'touchStart', finger),
        touch(cdp, 'touchEnd', []),
        touch(cdp, 'touchStart', finger),
        touch(cdp, 'touchEnd', []),
      ]);
      await page.waitForTimeout(250);
      const closed2 = await page.evaluate(() => (window as any).__tf.game.state.panel);
      expect(closed2 === null || closed2 === undefined, `${panel}: double tap within 150 ms closes (got ${closed2})`).toBe(true);
    }
    expect(errors).toEqual([]);
    console.log(report.join('\n'));
    await browser.close();
  });
}
