/* ==== LIVEOPS ==== S-f74251b: the install-to-Home-Screen hint says WHY (an installed game keeps the family worlds: Safari wipes a
   tab's data after 7 days unvisited, Home Screen apps are exempt). 956x440, RU + EN: visible, at most two lines, and it does not
   sit on the hotbar slots. */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

for (const lang of ['ru', 'en'] as const) {
  test(`install hint keeps-your-worlds line fits the phone (${lang}) @956x440`, async () => {
    test.setTimeout(180_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, '?pwahint=1');
    try {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
      await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click()); // the hint waits while the tutorial is open
      await page.waitForSelector('#pwaHint', { timeout: 30_000 });
      // one atomic read: a story dialog that opens later hides the hint by design
      const m = await page.evaluate(() => {
        const el = document.getElementById('pwaHint')!;
        const span = el.querySelector('span')!;
        const r = (e: Element) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
        return { text: span.textContent ?? '', box: r(el), spanH: span.getBoundingClientRect().height, lineH: parseFloat(getComputedStyle(span).lineHeight) || 18, slots: [...document.querySelectorAll('#hotbar > *')].map(r), buttons: [...document.querySelectorAll('button, [data-act], [data-btn], .orb')].filter((b) => !el.contains(b) && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => ({ ...r(b), name: (b.id || b.getAttribute('data-act') || b.textContent || '').trim().slice(0, 20) })) };
      });
      await page.screenshot({ path: `docs/shots/liveops-pwa-hint-${lang}-956x440.png` });
      expect(m.text).toContain(lang === 'ru' ? 'миры не сотрутся' : 'keeps your worlds safe');
      expect(Math.round(m.spanH / m.lineH), 'at most two lines').toBeLessThanOrEqual(2);
      expect(m.box.x).toBeGreaterThanOrEqual(0);
      expect(m.box.x + m.box.w).toBeLessThanOrEqual(956);
      const over = m.slots.filter((r) => r.w > 0 && !(r.x + r.w <= m.box.x || r.x >= m.box.x + m.box.w || r.y + r.h <= m.box.y || r.y >= m.box.y + m.box.h));
      console.log(`hint ${lang}: ${Math.round(m.box.w)}x${Math.round(m.box.h)} at y ${Math.round(m.box.y)}; hotbar slots under it: ${over.length}/${m.slots.length}`);
      const covered = m.buttons.filter((r) => r.w > 0 && !(r.x + r.w <= m.box.x || r.x >= m.box.x + m.box.w || r.y + r.h <= m.box.y || r.y >= m.box.y + m.box.h));
      expect(covered.map((b) => b.name), 'the hint covers no game button').toEqual([]);
      expect(over.length, 'the hint does not cover a hotbar slot').toBe(0);
    } finally {
      await browser.close();
    }
  });
}

// S-7c0911d: a panel opening hides the hint in the same frame (was up to 300 ms later, long enough to sit on a dialog's Skip).
test('S-7c0911d: the install hint goes the frame a panel opens @956x440', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?pwahint=1');
  try {
    // frames are ~300 ms in this container, as long as the old poll: stretch any 300 ms poll to 5 s so only a per-frame check passes
    await page.addInitScript(() => {
      const si = window.setInterval.bind(window);
      (window as unknown as { setInterval: typeof setInterval }).setInterval = ((fn: TimerHandler, ms?: number, ...a: unknown[]) => si(fn, ms === 300 ? 5000 : ms, ...a)) as typeof setInterval;
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
    await page.waitForSelector('#pwaHint', { timeout: 30_000 });
    const r = await page.evaluate(async () => {
      const raf = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));
      await raf();
      const t0 = performance.now();
      (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'openPanel', panel: 'inventory' });
      await raf(); // the next frame
      return { gone: !document.getElementById('pwaHint'), ms: Math.round(performance.now() - t0) };
    });
    console.log(`hint gone after ${r.ms} ms: ${r.gone}`);
    expect(r.gone).toBe(true);
  } finally {
    await browser.close();
  }
});
