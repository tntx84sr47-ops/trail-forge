import { test, expect } from '@playwright/test';
import { launch, tap, touch, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

async function give(page: any, items: Record<string, number>) {
  await page.evaluate((items: Record<string, number>) => {
    const t = (window as any).__tf;
    for (const [id, qty] of Object.entries(items)) {
      const row = t.state.inventory.find((i: any) => i.id === id);
      if (row) row.qty = qty;
      else t.state.inventory.push({ id, qty });
    }
  }, items);
}

async function tapEl(page: any, cdp: any, selector: string) {
  await page.evaluate((s: string) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), selector);
  await settled(page, selector); // the panel may still be scrolling / re-laying out under SwiftShader
  await tap(cdp, await centerOf(page, selector), 90);
}

test('R2a: craft sheet — tab, Make, queue runs, finished item lands in the backpack', async () => {
  test.setTimeout(150_000);
  const { page, cdp, browser } = await launch(undefined, '?gpu=1');
  page.setDefaultTimeout(20_000);
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await give(page, { wood: 20, fiber: 10 });
  const planks0 = await tf(page, "(tf.state.inventory.find((i) => i.id === 'plank')?.qty ?? 0)");

  await tap(cdp, await centerOf(page, '[data-act="craft"]'), 90);
  await page.waitForSelector('.craft-sheet .cs-tabs');
  await tap(cdp, await centerOf(page, '.cs-tab[data-ctab="can"]'), 90);
  await expect(page.locator('.cs-tab.on[data-ctab="can"]')).toHaveCount(1);
  const tile = '.cs-tile[data-rid="craft_plank"]';
  await page.waitForSelector(tile);
  await tap(cdp, await centerOf(page, tile), 90);
  await expect(page.locator(`${tile}.sel`)).toHaveCount(1);
  await page.waitForSelector('.cs-make:not([disabled])');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/R2-craft-sheet-land.png' });
  await tap(cdp, await centerOf(page, '.cs-make'), 90);

  await expect.poll(() => tf(page, 'tf.state.craftQueue.length')).toBeGreaterThan(0);
  await page.waitForSelector('.cs-queue .cs-job.active');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/R2-craft-queue-land.png' });

  await expect
    .poll(() => tf(page, "(tf.state.inventory.find((i) => i.id === 'plank')?.qty ?? 0)"), { timeout: 60_000, intervals: [500] })
    .toBeGreaterThan(planks0);
  expect(await tf(page, 'tf.state.craftQueue.length')).toBe(0);
  await browser.close();
});

test('R2b: backpack — wear clothing, eat meat (real taps)', async () => {
  test.setTimeout(120_000);
  const { page, cdp, browser } = await launch(undefined, '?gpu=1');
  page.setDefaultTimeout(20_000);
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await give(page, { hide_vest: 1, meat: 3 });
  // the game turns a raw durable row into a unique instance (uid, grade, durability) a moment later and re-sorts the bag: wait for it,
  // or the cell index below points at the wrong row and the open bag redraws (scroll back to 0) mid-test
  await page.waitForFunction(() => (window as any).__tf.state.inventory.some((i: any) => i.id === 'hide_vest' && i.uid), null, { timeout: 20_000 });
  await page.evaluate(() => {
    (window as any).__tf.state.vitals.hunger = 40;
  });

  await tapEl(page, cdp, '[data-act="bag"]');
  await page.waitForSelector('#panel .inv-tabs'); // Backpack: Items tab first (the bag grid), the doll is on the Worn tab
  const cell = async (id: string) =>
    page.evaluate((id: string) => {
      const t = (window as any).__tf;
      return t.state.inventory.findIndex((i: any) => i.id === id);
    }, id);

  const vest = await cell('hide_vest');
  await tapEl(page, cdp, `#panel [data-inv="${vest}"]`);
  await page.waitForSelector('#panel [data-wear]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/R2-backpack-card-land.png' });
  await tapEl(page, cdp, '#panel [data-wear]');
  await expect.poll(() => tf(page, 'tf.state.equipment.chest')).toBe('hide_vest');

  const meat0 = await tf(page, "tf.state.inventory.find((i) => i.id === 'meat').qty");
  const hunger0 = await tf(page, 'tf.state.vitals.hunger');
  const meat = await cell('meat');
  await tapEl(page, cdp, `#panel [data-inv="${meat}"]`);
  await page.waitForSelector('#panel [data-use]');
  await tapEl(page, cdp, '#panel [data-use]');
  await expect.poll(() => tf(page, "tf.state.inventory.find((i) => i.id === 'meat')?.qty ?? 0")).toBe(meat0 - 1);
  expect(await tf(page, 'tf.state.vitals.hunger')).toBeGreaterThan(hunger0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/R2-backpack-worn-land.png' });

  // take it off again with a real tap on the worn slot (Worn tab)
  await tapEl(page, cdp, '#panel [data-inv-tab="gear"]');
  await expect(page.locator('#panel .gear-slot.on[data-gear="chest"]')).toHaveCount(1);
  await tapEl(page, cdp, '#panel .gear-slot.on[data-gear="chest"]');
  await expect.poll(() => tf(page, 'tf.state.equipment.chest ?? null')).toBe(null);
  await browser.close();
});

test('R2c: swimming — enter the lake, dive with Crouch, the air bar drains', async () => {
  test.setTimeout(150_000);
  const { page, cdp, browser } = await launch(undefined, '?gpu=1');
  page.setDefaultTimeout(20_000);
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const lake = t.state.lake;
    t.state.player.position.x = lake.x;
    t.state.player.position.z = lake.z;
    t.state.player.position.y = t.heightAt(lake.x, lake.z) + 0.5;
  });
  await expect.poll(() => tf(page, 'tf.state.player.swimming')).toBe(true);
  const max = await tf(page, 'tf.state.vitals.maxBreath ?? 20');
  expect(await tf(page, 'tf.state.vitals.breath ?? 20')).toBeGreaterThanOrEqual(max - 3); // the lake centre is deep now: a second or two under water before the check is fine; the dive below is what matters

  // hold Crouch with a real finger: dive
  const crouch = await centerOf(page, '[data-btn="crouch"]');
  await touch(cdp, 'touchStart', [{ ...crouch, id: 1 }]);
  await expect.poll(() => tf(page, 'tf.state.vitals.breath'), { timeout: 40_000, intervals: [500] }).toBeLessThan(max - 2);
  await expect(page.locator('#airBar')).toBeVisible();
  const bar = await page.locator('#airBar').boundingBox();
  expect(bar!.height, 'air bar is not collapsed by the hide-full vitals rule').toBeGreaterThan(8);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/R2-swim-air-land.png' });
  expect(await tf(page, 'tf.state.vitals.hp')).toBeGreaterThan(0);
  await touch(cdp, 'touchEnd', []);
  await browser.close();
});
