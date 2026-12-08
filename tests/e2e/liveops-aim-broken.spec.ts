/* ==== LIVEOPS ==== S-a9b3ec7 at 956x440 touch: a broken sling in hand — the Aim button (where the thumb is while
   shooting) and the Fire buttons (right and left thumb) carry the same red frame and «Сломано» / "Broken" word as its hotbar slot; a working sling has none,
   and the mark goes after a repair. RU + EN. Shots: docs/shots/liveops-aim-broken-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const aim = (page: Page) => page.evaluate(() => {
  const b = document.querySelector('[data-btn="aim"]') as HTMLElement | null;
  if (!b || getComputedStyle(b).display === 'none') return null;
  const r = b.getBoundingClientRect();
  return { content: getComputedStyle(b, '::after').content, border: getComputedStyle(b).borderTopColor, aria: b.getAttribute('aria-description'), top: r.top - 8, right: r.right };
});

for (const lang of ['ru', 'en'] as const) {
  test(`S-a9b3ec7: a broken sling marks the Aim button (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    const slot = 5;
    await page.evaluate((slot) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.story) st.story.card = null;
      st.inventory.push({ id: 'sling', qty: 1, dur: 0, uid: 'e2e-sling' });
      tf.command({ type: 'setHotbarItem', slot, itemId: 'sling' });
      tf.command({ type: 'hotbar', slot: 0 }); // another tool in hand: the tap below is a first tap (a second one opens Repair, S-d911d1c)
    }, slot);
    expect(await page.evaluate((slot) => (window as any).__tf.state.hotbar[slot], slot)).toBe('sling');
    // take the sling with a real finger
    const c = await page.evaluate((slot) => { const r = document.querySelector(`#hotbar .hb[data-h="${slot}"]`)!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, slot);
    await tap(cdp, c, 80);
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.hotbarIndex)).toBe(slot);
    const word = lang === 'ru' ? '"Сломано"' : '"Broken"';
    await expect.poll(async () => (await aim(page))?.content, { timeout: 10_000 }).toBe(word);
    const a = (await aim(page))!;
    expect(a.border).toBe('rgb(224, 69, 58)');
    expect(a.aria).toBe(word.slice(1, -1));
    expect(a.top).toBeGreaterThanOrEqual(0);
    expect(a.right).toBeLessThanOrEqual(956);
    expect(await page.evaluate(() => document.getElementById('itemsOv')?.hidden ?? true)).toBe(true);
    // every visible button that shoots with it says so too (right Fire, left-thumb Fire)
    expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-btn="fire"], [data-btn="fire2"]')].filter((b) => getComputedStyle(b).display !== 'none').map((b) => b.hasAttribute('data-broken')))).not.toContain(false);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/shots/liveops-aim-broken-${lang}-956x440.png` });
    // repaired → the mark goes (the Aim button stays)
    await page.evaluate(() => { (window as any).__tf.state.inventory.find((r: any) => r.uid === 'e2e-sling').dur = 40; });
    await expect.poll(async () => (await aim(page))?.content, { timeout: 5_000 }).toBe('none');
    await browser.close();
  });
}
