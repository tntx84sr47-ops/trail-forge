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

test('R3.4: no window overlaps the hotbar in landscape', async () => {
  test.setTimeout(180_000);
  const { page, browser } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  const open = async (panel: string | null) => {
    await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), panel);
    await page.waitForTimeout(1200);
  };
  const hotbarShown = () =>
    page.evaluate(() => {
      const h = document.querySelector('.hotbar') as HTMLElement;
      return getComputedStyle(h).visibility !== 'hidden';
    });
  expect(await hotbarShown()).toBe(true);
  for (const panel of ['inventory', 'craft', 'journal', 'build']) {
    await open(null);
    await open(panel);
    expect(await hotbarShown(), `${panel}: hotbar hidden while the window is open`).toBe(false);
    const r = await page.evaluate(() => {
      const b = document.getElementById('panel')!.getBoundingClientRect();
      return { bottom: b.bottom, top: b.top };
    });
    expect(r.bottom, `${panel}: window fits the screen`).toBeLessThanOrEqual(390);
    if (panel === 'inventory') await page.screenshot({ path: 'docs/shots/R3-window-no-hotbar-land.png' });
  }
  await open(null);
  expect(await hotbarShown()).toBe(true);
  await browser.close();
});

test('R3.5: child mode shows the simplified toast text (EN and RU)', async () => {
  test.setTimeout(120_000);
  const { page, browser } = await launch();
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  const toastText = async () => {
    await page.evaluate(() => (window as any).__tf.command({ type: 'exportSave' }));
    await page.waitForSelector('.toast-item', { timeout: 15_000 });
    const text = await page.locator('.toast-item').last().innerText();
    await page.evaluate(() => document.querySelectorAll('.toast-item').forEach((e) => e.remove()));
    return text;
  };
  for (const [loc, plain, kid] of [
    ['en', 'Save code ready', 'Saved!'],
    ['ru', 'Код сохранения готов', 'Сохранено!'],
  ] as const) {
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), loc);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
    await page.evaluate(() => (window as any).__tf.command({ type: 'setChildMode', on: false }));
    expect(await toastText()).toBe(plain);
    await page.evaluate(() => (window as any).__tf.command({ type: 'setChildMode', on: true }));
    expect(await toastText()).toBe(kid);
  }
  await browser.close();
});
