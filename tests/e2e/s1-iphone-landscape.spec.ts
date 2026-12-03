/* S1: iPhone 17 Pro (874×402) and Pro Max (956×440) landscape: name plates never sit on the action hint or the
   gather card, nothing important is hidden under the Dynamic Island side (safe-area is 0 in Chromium, so the
   CSS uses of env(safe-area-inset-*) are checked by reading the stylesheet rules). */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
for (const vp of [{ width: 956, height: 440 }, { width: 874, height: 402 }]) {
  test(`S1: companion plate and action hint do not overlap @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(180_000);
    const { page, browser } = await launch(vp, '?gpu=1');
    await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
    await page.evaluate(() => {
      const t = (window as any).__tf;
      const g = t.game;
      const tree = g.state.resources.filter((r: any) => r.kind === 'tree').sort((a: any, b: any) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
      g.state.player.position.x = tree.x + 1;
      g.state.player.position.z = tree.z;
      t.command({ type: 'hotbar', slot: 0 });
      for (let i = 0; i < 10; i++) t.tick(0.1);
    });
    await page.waitForFunction(() => !document.getElementById('gatherBar')?.hidden, null, { timeout: 30_000 });
    let tagsSeen = 0;
    for (let k = 0; k < 8; k++) {
      await page.evaluate((a) => {
        const t = (window as any).__tf;
        t.game.state.player.yaw = a;
        t.tick(0.05);
      }, (k * Math.PI) / 4);
      await page.waitForTimeout(700);
      const res = await page.evaluate(() => {
        const rect = (e: Element) => e.getBoundingClientRect();
        const blockers = ['#gatherBar', '#worldPrompt'].map((s) => document.querySelector(s) as HTMLElement).filter((e) => e && !e.hidden && rect(e).width > 0).map(rect);
        const tags = [...document.querySelectorAll('#presenceLayer .wtag, #presenceLayer .presence-name, #presenceLayer .edge-tag')].map(rect);
        const hits = tags.filter((r) => blockers.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)).length;
        return { tags: tags.length, hits, offscreen: tags.filter((r) => r.right > innerWidth || r.left < 0).length };
      });
      tagsSeen += res.tags;
      expect(res.hits, `yaw step ${k}: plates on hint/card`).toBe(0);
    }
    expect(tagsSeen, 'companion plate was on screen at least once').toBeGreaterThan(0);
    await page.screenshot({ path: `docs/shots/S1-iphone-${vp.width}x${vp.height}-land.png` });

    const css = await page.evaluate(() => {
      const out: string[] = [];
      for (const sh of [...document.styleSheets]) {
        try {
          for (const r of [...sh.cssRules]) if (r.cssText.includes('safe-area-inset-left') || r.cssText.includes('safe-area-inset-right')) out.push(r.cssText.slice(0, 60));
        } catch { /* cross-origin */ }
      }
      return out.length;
    });
    expect(css, 'HUD rules honour left/right safe-area (Dynamic Island)').toBeGreaterThan(5);
    await browser.close();
  });
}
