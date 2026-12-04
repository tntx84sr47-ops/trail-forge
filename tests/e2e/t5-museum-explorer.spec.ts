import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** T-5 stage 5: G6 museum (Trophies tab in the journal) and Little Explorer (picture games) wired in. 956x440, real CDP touches. SwiftShader. */
const VP = { width: 956, height: 440 };
type TF = { state: { quests: { done: Record<string, unknown>; flags: Record<string, true> }; story: { mini: Record<string, number> } }; command: (c: unknown) => void };
const tfEval = <T>(page: Page, fn: (tf: TF) => T) => page.evaluate(`(${fn.toString()})(window.__tf)`) as Promise<T>;

test('T5-museum: journal has a Trophies tab; earned bosses/lanterns show, locked ones are dim', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await tfEval(page, (tf) => {
    tf.state.quests.done['ch3_shrine'] = 1;
    tf.state.quests.done['prologue'] = 1;
    tf.state.quests.flags['unlock:lake_lantern'] = true;
    tf.command({ type: 'openPanel', panel: 'journal' });
  });
  await expect(page.locator('#q1-tabs [data-q1tab="trophies"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#q1-tabs [data-q1tab="trophies"]')).toContainText('3/');
  await tap(cdp, await centerOf(page, '#q1-tabs [data-q1tab="trophies"]'), 80);
  await expect(page.locator('#q1-trophies[data-ready="1"] img')).toHaveCount(3, { timeout: 15_000 });
  const dim = await page.evaluate(() => [...document.querySelectorAll('#q1-trophies section > div > div')].filter((c) => (c as HTMLElement).style.opacity === '0.52').length);
  expect(dim).toBeGreaterThan(10);
  await page.screenshot({ path: 'docs/shots/t5-museum-956x440.png' });
  await browser.close();
});

test('T5-explorer: picture pet game by real touch fills the museum slot and closes by a 900 ms hold', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await tfEval(page, (tf) => tf.command({ type: 'openPanel', panel: 'minigames' }));
  await expect(page.locator('#g6-explorer [data-g6x="pet"]')).toBeVisible({ timeout: 15_000 });
  await tap(cdp, await centerOf(page, '#g6-explorer [data-g6x="pet"]'), 80);
  await expect(page.locator('section button[aria-label="Pet"]')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/t5-explorer-pet-956x440.png' });
  const pet = async () => centerOf(page, 'section button[aria-label="Pet"]');
  for (let i = 0; i < 3; i++) {
    await tap(cdp, await pet(), 80);
    await page.waitForTimeout(250);
  }
  await expect.poll(() => tfEval(page, (tf) => tf.state.story.mini['pet'] ?? 0), { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
  const before = await tfEval(page, (tf) => tf.state.story.mini['pet'] ?? 0);
  await tap(cdp, await pet(), 80);
  await tap(cdp, await pet(), 80);
  await page.waitForTimeout(400);
  expect(await tfEval(page, (tf) => tf.state.story.mini['pet'] ?? 0), 'one finished session counts once').toBe(before);
  await tap(cdp, await centerOf(page, 'section button[aria-label="Hold to exit"]'), 200);
  await page.waitForTimeout(500);
  await expect(page.locator('section button[aria-label="Hold to exit"]')).toBeVisible();
  await tap(cdp, await centerOf(page, 'section button[aria-label="Hold to exit"]'), 1200);
  await expect(page.locator('section button[aria-label="Hold to exit"]')).toHaveCount(0, { timeout: 5000 });
  expect(await page.evaluate(() => (window as any).__tfWire.probe().sfxErrors), 'explorer sounds never throw').toEqual([]);
  await browser.close();
});
