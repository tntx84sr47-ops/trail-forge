/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD (owner 2026-12-07 "the windows look stupid"): no window may sit on the HUD chrome (stat bars, coin chip, top buttons),
 *  and its close control must be the topmost thing at its centre. Chromium + SwiftShader emulation, not a physical iPhone. */
const PANELS = ['inventory', 'craft', 'journal', 'album', 'skills', 'together', 'cart', 'market', 'exchange', 'hero', 'build', 'blueprints', 'controls', 'parental', 'village'];
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`windows never sit on the HUD chrome and ✕ is topmost @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(400_000);
    const { browser, page } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); (window as any).__tf.state.quests.scenes.length = 0; });
    const bad: string[] = [];
    for (const p of PANELS) {
      await page.evaluate((id) => (window as any).__tf.command({ type: 'openPanel', panel: id }), p);
      await page.waitForTimeout(1200);
      const r = await page.evaluate(() => {
        const win = document.getElementById('panel') as HTMLElement;
        if (!win || win.hidden) return { skip: true } as any;
        const a = win.getBoundingClientRect();
        const vis = (e: HTMLElement) => { const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
        const hits: string[] = [];
        document.querySelectorAll<HTMLElement>('#hud .topbar *, #hud .top-actions *').forEach((el) => {
          if (el.childElementCount > 0 || !vis(el)) return;
          const b = el.getBoundingClientRect();
          if (b.width < 2 || b.height < 2) return;
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) hits.push(el.className?.toString() || el.tagName);
        });
        const x = [...win.querySelectorAll<HTMLElement>('.pn-x, [data-x]')].find((e) => e.getBoundingClientRect().width > 0);
        let xTop = true;
        if (x) { const b = x.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); xTop = !!t && (t === x || x.contains(t)); }
        return { hits, xTop, hasX: !!x };
      });
      if (r.skip) continue;
      if (r.hits.length) bad.push(`${p}: HUD chrome under window: ${r.hits.join(',')}`);
      if (!r.xTop) bad.push(`${p}: ✕ is covered`);
    }
    await browser.close();
    expect(bad).toEqual([]);
  });
}
