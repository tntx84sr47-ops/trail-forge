/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** LEAD (owner 2026-12-07 "too many buttons in the main menu"): the pause menu is five labelled groups of icon tiles with jump chips;
 *  nothing from the HUD shows through; every visible tile is topmost and >= 40 px tall; a chip scrolls to its group; Resume closes.
 *  Chromium + SwiftShader emulation, not a physical iPhone. */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`pause menu is grouped tiles, tiles are tappable, chips jump @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      (window as any).__tf.state.quests.scenes.length = 0;
      (window as any).__tf.command({ type: 'openPanel', panel: 'pause' });
    });
    await page.waitForSelector('.menu.paused .mn-sec', { state: 'attached' });
    await page.waitForTimeout(700);

    const info = await page.evaluate(() => ({
      secs: [...document.querySelectorAll('.menu.paused .mn-sec')].map((s) => (s as HTMLElement).dataset.sec),
      tiles: document.querySelectorAll('.menu.paused .mn-grid button[data-m]').length,
      chips: [...document.querySelectorAll('.menu.paused .mn-jump [data-mn-go]')].map((c) => (c as HTMLElement).dataset.mnGo),
      headings: [...document.querySelectorAll('.menu.paused .mn-sec h4')].map((h) => h.textContent || ''),
    }));
    expect(info.secs).toEqual(['play', 'hero', 'trade', 'act', 'more']);
    expect(info.chips).toEqual(['play', 'hero', 'trade', 'act', 'more']);
    expect(info.tiles, 'a bounded number of tiles, no wall of buttons').toBeLessThanOrEqual(30);
    expect(info.headings.every((h) => h.trim().length > 0 && !h.includes('menu.sec')), 'group headings are real text').toBe(true);

    // the HUD (stat bars, chips, top buttons) is not visible behind the menu
    const hudShowing = await page.evaluate(() => ['.topbar', '.top-actions'].filter((q) => {
      const e = document.querySelector(q) as HTMLElement | null;
      return !!e && getComputedStyle(e).visibility !== 'hidden';
    }));
    expect(hudShowing, 'HUD hidden behind the menu').toEqual([]);

    // every tile: scroll into view, topmost at its centre, >= 40 px tall
    const bad = await page.evaluate(async () => {
      const out: string[] = [];
      for (const b of document.querySelectorAll<HTMLElement>('.menu.paused .mn-grid button[data-m]')) {
        if (getComputedStyle(b).display === 'none') continue;
        b.scrollIntoView({ block: 'center' });
        await new Promise((r) => setTimeout(r, 30));
        const r = b.getBoundingClientRect();
        const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!(t === b || b.contains(t))) out.push(`${b.dataset.m}: covered`);
        if (r.height < 40) out.push(`${b.dataset.m}: ${Math.round(r.height)}px`);
      }
      return out;
    });
    expect(bad).toEqual([]);

    // chip -> the group heading lands inside the scroll viewport
    await page.evaluate(() => { (document.querySelector('.pn-scroll') as HTMLElement).scrollTop = 0; });
    await tap(cdp, await centerOf(page, '.mn-jump [data-mn-go="more"]'));
    await page.waitForTimeout(700);
    const moreVisible = await page.evaluate(() => {
      const sc = document.querySelector('.pn-scroll') as HTMLElement;
      const h = document.querySelector('.mn-sec[data-sec="more"]') as HTMLElement;
      const a = sc.getBoundingClientRect(); const b = h.getBoundingClientRect();
      return sc.scrollTop > 0 && b.top < a.bottom && b.bottom > a.top;
    });
    expect(moreVisible, 'the More chip scrolls to its group').toBe(true);

    // Resume closes by a real tap
    await tap(cdp, await centerOf(page, '[data-m="resume"]'));
    await page.waitForFunction(() => (window as any).__tf.state.panel === null, null, { timeout: 5000 });
    await browser.close();
  });
}
