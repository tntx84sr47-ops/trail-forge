/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * S-fef2336 (owner: "windows look stupid"): Market away from every village and Exchange with nobody near used to be a
 * full-height dark card with one grey line and tabs that all led to it. Now: icon + one line + one action, no useless tabs,
 * a short card, one ✕. Real CDP touches; 956x440 and 844x390 emulated touch (not an iPhone).
 * Shots: docs/shots/world-s-fef2336-{market,exchange}-<w>.png
 */
for (const vp of [
  { width: 956, height: 440 },
  { width: 844, height: 390 },
]) {
  test(`empty Market / Exchange: one line, one action @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(vp, '?gpu=1');
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
    await page.evaluate(() => {
      const g = document.getElementById('rotateGate');
      if (g) (g as HTMLElement).hidden = true;
      document.getElementById('hud')?.classList.remove('portrait-blocked');
      const tf = (window as any).__tf;
      tf.command({ type: 'setQuality', q: 'low' });
      tf.goCamp();
      (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
    });
    await page.waitForTimeout(600);

    // ---- Market
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'market' }));
    await page.waitForSelector('.mk-empty [data-mapgo]');
    const mk = await page.evaluate(() => {
      const p = document.getElementById('panel')!;
      const r = p.getBoundingClientRect();
      const go = p.querySelector('[data-mapgo]')!.getBoundingClientRect();
      return {
        tabs: p.querySelectorAll('[data-mt]').length,
        closes: [...p.querySelectorAll('[data-x]')].filter((e) => (e as HTMLElement).offsetParent !== null).length,
        line: p.querySelector('.mk-empty-t')?.textContent ?? '',
        h: r.height,
        vh: innerHeight,
        goH: go.height,
        id: (p.querySelector('[data-mapgo]') as HTMLElement).dataset.mapgo,
      };
    });
    expect(mk.tabs, 'no tabs away from a village').toBe(0);
    expect(mk.closes, 'one visible close control').toBe(1);
    expect(mk.line).toMatch(/Nearest village: .+, \d+ m|Ближайшая деревня: .+, \d+ м/);
    expect(mk.h, `card shrinks to its content (${mk.h} of ${mk.vh})`).toBeLessThan(mk.vh * 0.62);
    expect(mk.goH).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `docs/shots/world-s-fef2336-market-${vp.width}.png` });
    const want = await page.evaluate((id) => {
      const v = (window as any).__tf.state.villages.find((x: any) => x.id === id);
      return `${Math.round(v.center.x)},${Math.round(v.center.z)}`;
    }, mk.id);
    await tap(cdp, await centerOf(page, '[data-mapgo]'), 70);
    await expect(page.locator('#mapV2')).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.panel)).toBe(null);
    await expect.poll(() => page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.pin)).toBe(want);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/shots/world-s-fef2336-map-pin-${vp.width}.png` });
    await tap(cdp, await centerOf(page, '#mapV2Close'), 70);
    await expect(page.locator('#mapV2')).toBeHidden();

    // ---- Exchange
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'exchange' }));
    await page.waitForSelector('.mk-empty');
    const ex = await page.evaluate(() => {
      const p = document.getElementById('panel')!;
      return { line: p.querySelector('.mk-empty-t')?.textContent ?? '', h: p.getBoundingClientRect().height, fam: !!p.querySelector('.mk-empty [data-xt="family"]') };
    });
    expect(ex.line).toMatch(/No players nearby|Рядом нет игроков/);
    expect(ex.h).toBeLessThan(vp.height * 0.75);
    await page.screenshot({ path: `docs/shots/world-s-fef2336-exchange-${vp.width}.png` });
    if (ex.fam) {
      await tap(cdp, await centerOf(page, '.mk-empty [data-xt="family"]'), 70);
      await expect(page.locator('[data-xt="family"].on')).toBeVisible();
      await page.evaluate(() => (document.querySelector('[data-xt="players"]') as HTMLElement | null)?.click()); // leave the tab as the next test expects
    }
    await browser.close();
  });
}
