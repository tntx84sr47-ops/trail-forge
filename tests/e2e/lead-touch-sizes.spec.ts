import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** S-79d10da: every control in every main window is at least 44 px (a child's finger) at 956x440 and 844x390. */
const PANELS = ['hero', 'craft', 'skills', 'journal', 'cart', 'together', 'controls', 'parental', 'album', 'science', 'build', 'photo', 'chat', 'report'];
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`all window controls >= 44 px @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(300_000);
    const { browser, page } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const t = (window as any).__tf;
      if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
      if (t.state.story) t.state.story.card = null;
      t.command({ type: 'setQuality', q: 'low' });
    });
    const bad: string[] = [];
    for (const id of PANELS) {
      await page.evaluate((id) => (window as any).__tf.command({ type: 'openPanel', panel: id }), id);
      await page.waitForTimeout(700);
      const small = await page.evaluate(() => {
        const pn = (document.getElementById('panel') ?? document.querySelector('.panel')) as HTMLElement | null;
        if (!pn || pn.hidden) return null;
        const vis = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
        return [...pn.querySelectorAll('button, [role=button], a[href], input, select')].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 43.5; })
          .map((e) => `${e.tagName.toLowerCase()}.${String((e as HTMLElement).className).split(' ')[0]} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
      });
      if (small === null) continue;
      for (const s of small) bad.push(`${id}: ${s}`);
      if (id === 'controls' && vp.width === 956) await page.screenshot({ path: 'docs/shots/lead-touch-controls-956x440.png' });
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    }
    expect(bad, 'controls under 44 px').toEqual([]);
    await browser.close();
  });
}
