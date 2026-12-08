import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** WINDOWS-1: one close control (the header ✕, >= 44 px, a real tap closes), no footer Close on phone-height windows, content reaches the window's bottom edge. */
const PANELS = ['journal', 'skills', 'science', 'controls', 'parental', 'album'];
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`windows: one close, more room @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const t = (window as any).__tf;
      if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
      if (t.state.story) t.state.story.card = null;
      t.command({ type: 'setQuality', q: 'low' });
    });
    const seen: string[] = [];
    for (const id of PANELS) {
      await page.evaluate((id) => (window as any).__tf.command({ type: 'openPanel', panel: id }), id);
      await page.waitForFunction((id) => (window as any).__tf.state.panel === id, id, { timeout: 15_000 });
      await page.waitForTimeout(500);
      const v = await page.evaluate(() => {
        const pn = document.getElementById('panel') ?? document.querySelector('.panel');
        if (!pn) return null;
        const vis = (e: Element) => (e as HTMLElement).offsetParent !== null && e.getBoundingClientRect().width > 0;
        const closers = [...pn.querySelectorAll('[data-x], .pn-x')].filter(vis).map((e) => ({ w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height), foot: !!e.closest('.pn-foot') }));
        const r = pn.getBoundingClientRect();
        return { closers, bottom: Math.round(r.bottom), top: Math.round(r.top), gen: (pn as HTMLElement).dataset.gen ?? '' };
      });
      if (!v || v.gen !== '1') continue; // only the framed generic windows (head + scroll + foot) are covered here
      seen.push(id);
      expect(v.closers.filter((c) => c.foot), `${id}: no footer Close`).toHaveLength(0);
      expect(v.closers.length, `${id}: exactly one close control`).toBe(1);
      expect(Math.min(v.closers[0]!.w, v.closers[0]!.h), `${id}: close >= 44px`).toBeGreaterThanOrEqual(44);
      expect(v.bottom, `${id}: inside the viewport`).toBeLessThanOrEqual(vp.height + 0.5);
      if (id === 'journal' || id === 'skills') await page.screenshot({ path: `docs/shots/lead-windows-${id}-${vp.width}x${vp.height}.png` });
    }
    expect(seen.length, 'framed windows checked: ' + seen.join(',')).toBeGreaterThanOrEqual(3);
    // a real finger on the one ✕ closes the window
    await settled(page, '#panel .pn-x');
    await tap(cdp, await centerOf(page, '#panel .pn-x'), 90);
    await page.waitForFunction(() => (window as any).__tf.state.panel === null, null, { timeout: 15_000 });
    await browser.close();
  });
}
