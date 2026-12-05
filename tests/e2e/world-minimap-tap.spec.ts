import { test, expect } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * L12 / G42: the minimap is tappable in world v1 (round map only), its square corners stay with the look pad,
 * and world v2 keeps its own opener (tap opens the world map). Real CDP touches at 956x440. Emulation, not an iPhone.
 */
const state = (page: import('@playwright/test').Page) =>
  page.evaluate(() => ({
    collapsed: document.getElementById('minimapWrap')!.classList.contains('collapsed'),
    panel: (window as any).__tf.game.state.panel as string | null,
    map2: !(document.getElementById('mapV2') as HTMLElement | null)?.hidden,
  }));

test('minimap tap: v1 collapses / opens the village, corners fall through, v2 opens the map', async () => {
  test.setTimeout(300_000);
  {
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1');
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => document.getElementById('minimapWrap')!.getBoundingClientRect().toJSON());
    const hit = await page.evaluate(([cx, cy, kx, ky]) => {
      const a = document.elementFromPoint(cx!, cy!);
      const b = document.elementFromPoint(kx!, ky!);
      return { centre: a?.id ?? a?.tagName, corner: b?.id || b?.className || b?.tagName, cornerIsMap: !!b?.closest('#minimapWrap') };
    }, [r.x + r.width / 2, r.y + r.height / 2, r.x + 6, r.y + r.height - 6]);
    // the host who may switch worlds gets the world-map opener over the minimap; everyone else hits the minimap itself
    expect(['minimap', 'mapV2Open']).toContain(hit.centre);
    expect(hit.cornerIsMap, `corner hit ${hit.corner}`).toBe(false);
    const s0 = await state(page);
    await tap(cdp, await centerOf(page, '#minimap'), 70);
    await page.waitForTimeout(500);
    const s1 = await state(page);
    if (hit.centre === 'minimap') {
      expect(s1.collapsed).toBe(!s0.collapsed); // away from villages: collapse, tap again to expand
      await tap(cdp, await centerOf(page, '#minimap'), 70);
      await page.waitForTimeout(400);
      expect((await state(page)).collapsed).toBe(s0.collapsed);
    } else {
      expect(s1.map2).toBe(true); // the world card (switch to v2) opened
      await page.evaluate(() => (document.getElementById('mapV2Close') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      await expect.poll(async () => (await state(page)).map2).toBe(false);
    }
    // at a village centre: tap opens the village panel
    await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
    await page.waitForTimeout(1200); // the opener re-places every 400 ms
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('mapV2Open') ?? document.body).display)).not.toBe('block');
    await tap(cdp, await centerOf(page, '#minimap'), 70);
    await expect.poll(async () => (await state(page)).panel, { timeout: 10_000 }).toBe('village');
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/shots/world-minimap-v1-village-956x440.png' });
    await browser.close();
  }
  {
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.waitForTimeout(1500);
    const s0 = await state(page);
    await tap(cdp, await centerOf(page, '#minimap'), 70);
    await expect.poll(async () => (await state(page)).map2, { timeout: 10_000 }).toBe(true);
    expect((await state(page)).collapsed).toBe(s0.collapsed); // the v1 handler did not run underneath
    await browser.close();
  }
});
