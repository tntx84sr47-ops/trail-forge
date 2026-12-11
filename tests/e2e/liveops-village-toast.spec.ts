/* ==== LIVEOPS ==== S-4fa11e9 at 956x440: the village sim sends its toasts with the RUSSIAN village names; an English
   phone now reads «Caravan <EN name> → <EN name>», a Russian one keeps «Караван …». The toast goes through the game's
   real event path (one event added to drainEvents exactly as shared/villages/sim.ts emits it).
   Shots: docs/shots/liveops-village-toast-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function caravan(page: Page) {
  return page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const vs = tf.state.villages;
    const [a, b] = [vs[0], vs[1]];
    // shot only: the software-GPU screenshot is slower than the toast's 3 s, so its 3000 ms timer lasts 20 s until restored
    const w = window as any;
    w.__origST = window.setTimeout;
    w.setTimeout = (f: TimerHandler, ms?: number, ...x: unknown[]) => w.__origST(f, ms === 3000 ? 20_000 : ms, ...x);
    const g = tf.game;
    const orig = g.drainEvents.bind(g);
    let once = true;
    g.drainEvents = () => {
      const out = orig();
      if (once) {
        once = false;
        out.push({ type: 'toast', key: 'toast.village_caravan', args: { from: a.name.ru, to: b.name.ru } }); // as sim.ts does
      }
      return out;
    };
    return { a: a.name, b: b.name };
  });
}

for (const lang of ['ru', 'en'] as const) {
  test(`S-4fa11e9: the caravan toast names the villages in ${lang} @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    try {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.game?.drainEvents && (window as any).__tf.state.villages?.length >= 2, null, { timeout: 120_000 });
      await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
      const { a, b } = await caravan(page);
      expect(a.ru).not.toBe(a.en); // the test means something only if the names differ
      const want = lang === 'en' ? `Caravan ${a.en} → ${b.en}` : `${a.ru} → ${b.ru}`;
      const stack = () => page.evaluate(() => document.getElementById('toastStack')?.textContent ?? '');
      await expect.poll(stack, { timeout: 10_000 }).toContain(want);
      if (lang === 'en') expect(/[а-яё]/i.test(await stack())).toBe(false); // no Russian left in the English toast
      await page.waitForTimeout(400);
      await page.screenshot({ path: `docs/shots/liveops-village-toast-${lang}-956x440.png` });
      await page.evaluate(() => { const w = window as any; if (w.__origST) window.setTimeout = w.__origST; });
    } finally {
      await browser.close();
    }
  });
}
