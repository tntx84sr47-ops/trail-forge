import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** STORY-SUBS L2 stage 2: the scenes whose cutscene was declared in the story notes (ch3_lantern_lit -> lake_lantern, epi_soot ->
 *  soot_gives_cargo) now start it (camera + subtitles instead of a plain card), and the Skip button is big. 956x440, real touch. */
const active = (page: Page) => page.evaluate(() => (window as any).__tfWire.cutsceneActive);
const seen = (page: Page) => page.evaluate(() => localStorage.getItem((window as any).__tfWire.cutsceneSeenKey ?? '') ?? JSON.stringify(Object.entries(localStorage).filter(([k]) => /cut/i.test(k))));

async function skip(page: Page, cdp: Parameters<typeof tap>[0]) {
  const pt = await page.evaluate(() => {
    const b = document.querySelector('body > div[style*="z-index: 900"] button') as HTMLElement | null;
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  });
  expect(pt, 'cutscene Skip button').not.toBeNull();
  expect(pt!.h, 'Skip is big').toBeGreaterThanOrEqual(56);
  expect(pt!.w).toBeGreaterThanOrEqual(120);
  await tap(cdp, { x: pt!.x, y: pt!.y }, 80);
}

for (const [scene, cutscene] of [['ch3_lantern_lit', 'lake_lantern'], ['epi_soot', 'soot_gives_cargo']] as const) {
  test(`scene ${scene} starts cutscene ${cutscene}; Skip is big and returns the game`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.evaluate((id) => {
      const st = (window as any).__tf.state;
      st.quests = st.quests || { v: 1, done: {}, active: {}, flags: {}, claimed: {}, scenes: [] };
      st.quests.scenes = [id];
    }, scene);
    await expect.poll(() => active(page), { timeout: 60_000, intervals: [500] }).toBe(true);
    // `active` turns true before the cutscene module is imported (dev server: slow first transform), the seen flag is written right after
    await expect.poll(() => seen(page), { timeout: 30_000 }).toContain(cutscene);
    await page.screenshot({ path: `docs/shots/lead-cutscene-${cutscene}-956x440.png` });
    await skip(page, cdp);
    await expect.poll(() => active(page), { timeout: 20_000 }).toBe(false);
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('ui-root')!).visibility)).not.toBe('hidden');
    await browser.close();
  });
}
