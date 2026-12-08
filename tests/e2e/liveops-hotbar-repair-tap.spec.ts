/* ==== LIVEOPS ==== S-d911d1c at 956x440 touch: the first finger tap on a broken tool's hotbar slot only selects it
   (as before); a second tap on that now-active slot opens the repair window with that very tool chosen. A working tool
   never opens it; a starting axe (wear in toolDurability) is in the repair list too. RU + EN. Shots: docs/shots/liveops-hotbar-repair-tap-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const centre = (page: Page, i: number) => page.evaluate((i) => {
  const r = document.querySelector(`#hotbar .hb[data-h="${i}"]`)!.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, i);
const overlay = (page: Page) => page.evaluate(() => {
  const ov = document.getElementById('itemsOv');
  return ov && !ov.hidden ? { title: ov.querySelector('h3')?.textContent ?? '', on: (ov.querySelector('.rp-row.on') as HTMLElement | null)?.dataset.rpTarget ?? null } : null;
});

for (const lang of ['ru', 'en'] as const) {
  test(`S-d911d1c: second tap on the active broken slot opens repair (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    const s = (await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.story) st.story.card = null;
      const axe = st.hotbar.indexOf('axe');
      const row = st.inventory.find((r: any) => r.id === 'axe');
      if (row && row.uid) row.dur = 0;
      else {
        st.inventory = st.inventory.filter((r: any) => r.id !== 'axe');
        st.toolDurability = { ...(st.toolDurability || {}), axe: 0 };
      }
      const other = st.hotbar.findIndex((id: string | null, i: number) => i !== axe && !!id);
      tf.command({ type: 'hotbar', slot: other });
      return { axe, other, uid: row?.uid ?? null };
    })) as { axe: number; other: number; uid: string | null };
    expect(s.axe).toBeGreaterThanOrEqual(0);
    expect(s.other).toBeGreaterThanOrEqual(0);
    await page.waitForFunction((i) => document.querySelector(`#hotbar .hb[data-h="${i}"]`)?.hasAttribute('data-broken'), s.axe, { timeout: 10_000 });

    // a working active slot tapped again: nothing opens
    await tap(cdp, await centre(page, s.other), 80);
    await page.waitForTimeout(600);
    expect(await overlay(page)).toBeNull();

    // first tap on the broken slot: selects it only
    await tap(cdp, await centre(page, s.axe), 80);
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.hotbarIndex)).toBe(s.axe);
    await page.waitForTimeout(600);
    expect(await overlay(page)).toBeNull();

    // second tap: the repair window, with the axe chosen
    await page.waitForTimeout(400);
    await tap(cdp, await centre(page, s.axe), 80);
    await expect.poll(() => overlay(page), { timeout: 10_000 }).not.toBeNull();
    const ov = (await overlay(page))!;
    expect(ov.title).toBe(await page.evaluate(() => (window as any).__tf.t?.('items.repair_title') ?? document.querySelector('#itemsOv h3')!.textContent));
    expect(ov.on).toBe(s.uid ? 'u:' + s.uid : 't:axe'); // the broken axe itself, also a starting one (repair-panel.ts, LEAD S-aedfecc)
    // listed once: LEAD S-aedfecc and LIVEOPS S-d911d1c both added starting tools the same day (the LIVEOPS copy is gone)
    expect(await page.locator(`#itemsOv .rp-row[data-rp-target="${s.uid ? 'u:' + s.uid : 't:axe'}"]`).count()).toBe(1);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/shots/liveops-hotbar-repair-tap-${lang}-956x440.png` });
    await browser.close();
  });
}
