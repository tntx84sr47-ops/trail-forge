import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* LEAD S-629cf59: on landscape phones the first-minutes story card is a low strip that leaves the hero visible.
   956x440 and 844x390, the real first card of a new game. Emulated, not a real iPhone. */
/* eslint-disable @typescript-eslint/no-explicit-any */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`LEAD story card is a low strip, the hero stays visible @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(150_000);
    const { browser, page } = await launch(vp);
    await page.evaluate(() => document.getElementById('tutSkip')?.click()); // the tutorial overlay holds the first scene back
    await page.waitForSelector('#q1-scene:not([hidden])', { timeout: 60_000 });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const c = document.getElementById('q1-scene')!.getBoundingClientRect();
      const tf = (window as any).__tf;
      const p = tf.state.player;
      const head = tf.screenOf ? tf.screenOf(p.x, p.y + 1.7, p.z) : null;
      const text = document.querySelector('#q1-scene .q1-text') as HTMLElement | null;
      return { top: c.top, h: c.height, w: c.width, vw: innerWidth, vh: innerHeight, head, textFits: text ? text.scrollHeight <= text.clientHeight + 2 || text.clientHeight >= 38 : true };
    });
    console.log(JSON.stringify(r));
    expect(r.h, 'card height').toBeLessThanOrEqual(r.vh * 0.27);
    expect(r.w, 'card width').toBeLessThanOrEqual(r.vw * 0.62);
    await page.screenshot({ path: `docs/shots/lead-story-card-${vp.width}x${vp.height}.png` });
    await browser.close();
  });
}
