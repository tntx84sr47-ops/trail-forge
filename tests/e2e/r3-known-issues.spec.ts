import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

test('R3.2: install hint never overlaps the tutorial or an open panel', async () => {
  test.setTimeout(120_000);
  const { page, browser } = await launch(undefined, '?pwahint=1');
  page.setDefaultTimeout(20_000);
  // fresh game: tutorial visible -> the hint must stay away even after its 600 ms timer
  await page.waitForFunction(() => !document.getElementById('tutorial')?.hidden);
  await page.waitForTimeout(6000);
  expect(await page.locator('#pwaHint').count()).toBe(0);

  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(6000);
  expect(await page.locator('#pwaHint').count(), 'panel open -> no hint').toBe(0);

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForSelector('#pwaHint', { timeout: 15_000 });
  // opening a window removes a shown hint at once
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await expect(page.locator('#pwaHint')).toHaveCount(0, { timeout: 5_000 });
  await browser.close();
});

test('R3.3: the camp signpost stays readable through a tree (x-ray silhouette)', async () => {
  test.setTimeout(120_000);
  const { page, browser } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const sp = t.signposts()[0];
    const p = t.game.state.player.position;
    p.x = sp.x + 5;
    p.z = sp.z + 5;
    for (let i = 0; i < 20; i++) t.tick(0.1);
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.command({ type: 'look', yaw: Math.atan2(5, 5) + Math.PI, pitch: -0.35 });
    t.cameraBasis();
  });
  await page.waitForTimeout(2500);
  expect(await tf(page, 'tf.signpostGhosts()')).toBeGreaterThanOrEqual(1);
  const at = await page.evaluate(() => {
    const t = (window as any).__tf;
    const sp = t.signposts()[0];
    return t.screenOf(sp.x, t.heightAt(sp.x, sp.z) + 2.3, sp.z);
  });
  expect(at.inFront).toBe(true);
  expect(at.left).toBeGreaterThan(0);
  expect(at.left).toBeLessThan(844);
  await page.screenshot({ path: 'docs/shots/R3-signpost-through-tree-land.png' });
  await browser.close();
});
