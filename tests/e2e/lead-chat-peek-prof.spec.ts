import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* LEAD S-c4d0fad: the chat peek never covers the profession rank chip, the gather card or the coins row (956x440, 844x390). Emulated. */
/* eslint-disable @typescript-eslint/no-explicit-any */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`LEAD chat peek vs rank chip @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(150_000);
    const { browser, page } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene').forEach((e) => e.remove()), 150); });
    // stand at the nearest tree with the axe so the gather card and the rank chip show
    await page.evaluate(() => {
      const tf = (window as any).__tf; const s = tf.state;
      const t = s.resources.filter((r: any) => r.kind === 'tree').sort((a: any, b: any) => Math.hypot(a.x - s.player.x, a.z - s.player.z) - Math.hypot(b.x - s.player.x, b.z - s.player.z))[0];
      s.player.x = t.x + 1.4; s.player.z = t.z;
    });
    await page.waitForSelector('#tf-gather-prof:not([hidden])', { timeout: 20_000 });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const b = (q: string) => { const e = document.querySelector(q) as HTMLElement | null; if (!e) return null; const c = e.getBoundingClientRect(); return c.width && c.height && getComputedStyle(e).display !== 'none' ? c : null; };
      const hit = (a: DOMRect | null, c: DOMRect | null) => !!a && !!c && !(a.bottom <= c.top || a.top >= c.bottom || a.right <= c.left || a.left >= c.right);
      const chat = b('#tf-chat-dock');
      return { chat: !!chat, prof: hit(chat, b('#tf-gather-prof')), gather: hit(chat, b('#gatherBar')), coins: hit(chat, b('#tf-coins')), vitals: hit(chat, b('#vitals')) };
    });
    console.log(JSON.stringify(r));
    expect([r.prof, r.gather, r.coins, r.vitals]).toEqual([false, false, false, false]);
    await page.screenshot({ path: `docs/shots/lead-chat-peek-prof-${vp.width}x${vp.height}.png` });
    await browser.close();
  });
}
