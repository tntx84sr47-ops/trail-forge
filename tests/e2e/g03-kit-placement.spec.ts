/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** G03: blueprint kit placement by real touch at 956x440 (SwiftShader: proves the UI/rules, not GPU look). */
const VP = { width: 956, height: 440 };
const tf = <T>(page: Page, fn: (tf: any) => T) => page.evaluate(`(${fn.toString()})(window.__tf)`) as Promise<T>;
const text = (page: Page, sel: string) => page.evaluate((s) => (document.querySelector(s) as HTMLElement | null)?.textContent ?? '', sel);
const shown = (page: Page, sel: string) => page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);

async function tapSel(page: Page, cdp: any, sel: string) {
  await page.waitForSelector(sel, { timeout: 20_000, state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center', inline: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp, await centerOf(page, sel), 70);
  await page.waitForTimeout(400);
}

test('G03: kit footprint shows the reason, rotate, cost confirmation, cancel, and the build lands', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await tf(page, (t) => {
    for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap']) t.state.inventory.push({ id, qty: 60 });
    t.state.quests.scenes.length = 0;
    t.command({ type: 'openPanel', panel: 'build' });
  });
  await tapSel(page, cdp, '[data-w1-kit="well"]');
  await tapSel(page, cdp, '[data-x]');
  await expect.poll(() => tf(page, (t) => t.state.panel), { timeout: 5000 }).toBeFalsy();
  await expect.poll(() => shown(page, '#w1-kitbar'), { timeout: 5000 }).toBe(true);

  const camp = await tf(page, (t) => ({ x: t.state.camp.x, z: t.state.camp.z }));
  const spotOk = () => text(page, '#w1-reason').then((r) => r === '' || /Slope|Склон/.test(r));
  let found = false;
  for (let r = 14; r <= 60 && !found; r += 6) {
    for (let k = 0; k < 8 && !found; k++) {
      const a = (k / 8) * Math.PI * 2;
      await tf(page, (t) => t); // keep the sticky disarm timer fresh
      await page.evaluate(([x, z]) => {
        const t = (window as any).__tf;
        t.state.player.position.x = x;
        t.state.player.position.z = z;
        t.state.player.position.y = t.heightAt(x, z) + 1;
        t.command({ type: 'look', yaw: 0, pitch: -0.1 });
      }, [camp.x + Math.sin(a) * r, camp.z + Math.cos(a) * r]);
      await page.waitForTimeout(450);
      if ((await shown(page, '#w1-kitbar')) && (await spotOk())) found = true;
    }
  }
  expect(found, 'a free spot for a well near the camp').toBe(true);
  expect(await text(page, '#w1-kitbar .w1-kitcost')).toMatch(/Цена|Cost/);

  const rot0 = await tf(page, (t) => t.state.build.rot);
  await tap(cdp, await centerOf(page, '[data-w1k="rot"]'), 70);
  await page.waitForTimeout(300);
  expect(await tf(page, (t) => t.state.build.rot)).not.toBe(rot0);

  const before = await tf(page, (t) => ({ n: t.state.builds.length, wood: t.state.inventory.find((s: any) => s.id === 'wood')?.qty ?? 0 }));
  await tap(cdp, await centerOf(page, '[data-w1k="place"]'), 70);
  await page.waitForTimeout(500);
  expect(await tf(page, (t) => t.state.builds.length), 'first tap only asks to confirm').toBe(before.n);
  expect(await text(page, '[data-w1k="place"]')).toMatch(/Подтвердить|Confirm/);
  expect(await text(page, '#w1-kitbar .w1-kitcost')).toMatch(/Спишется|You pay/);
  await page.screenshot({ path: 'docs/shots/g03-kit-confirm-956x440.png' });
  await tap(cdp, await centerOf(page, '[data-w1k="back"]'), 70);
  await page.waitForTimeout(300);
  expect(await text(page, '[data-w1k="place"]')).toMatch(/Поставить|Place/);
  expect(await tf(page, (t) => t.state.builds.length)).toBe(before.n);

  await tap(cdp, await centerOf(page, '[data-w1k="place"]'), 70);
  await page.waitForTimeout(300);
  await tap(cdp, await centerOf(page, '[data-w1k="place"]'), 70);
  await expect.poll(() => tf(page, (t) => t.state.builds.length), { timeout: 8000 }).toBeGreaterThan(before.n);
  expect(await tf(page, (t) => t.state.inventory.find((s: any) => s.id === 'wood')?.qty ?? 0)).toBeLessThan(before.wood);

  await tf(page, (t) => { for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap']) { const s = t.state.inventory.find((x: any) => x.id === id); if (s) s.qty = 200; else t.state.inventory.push({ id, qty: 200 }); } });
  // A spot on the water: red reason, Place refuses (nothing is paid).
  const lake = await tf(page, (t) => ({ x: t.state.lake.x, z: t.state.lake.z }));
  await page.evaluate(([x, z]) => {
    const t = (window as any).__tf;
    t.state.player.position.x = x;
    t.state.player.position.z = z;
    t.state.player.position.y = t.heightAt(x, z) + 1;
    t.command({ type: 'look', yaw: 0, pitch: -0.1 });
  }, [lake.x, lake.z]);
  await page.waitForTimeout(600);
  expect(await text(page, '#w1-reason')).toMatch(/Вода|Water|Занято|Blocked|опора|support/);
  expect(await page.evaluate(() => document.getElementById('w1-reason')!.classList.contains('bad'))).toBe(true);
  const n1 = await tf(page, (t) => t.state.builds.length);
  await tap(cdp, await centerOf(page, '[data-w1k="place"]'), 70);
  await page.waitForTimeout(400);
  expect(await text(page, '[data-w1k="place"]')).toMatch(/Поставить|Place/);
  expect(await tf(page, (t) => t.state.builds.length)).toBe(n1);
  await page.screenshot({ path: 'docs/shots/g03-kit-denied-956x440.png' });

  await tap(cdp, await centerOf(page, '[data-w1k="off"]'), 70);
  await page.waitForTimeout(400);
  expect(await shown(page, '#w1-kitbar')).toBe(false);
  expect(await tf(page, (t) => t.state.build.selected)).toBeFalsy();
  expect(await page.evaluate(() => (window as any).__tfWire.errors)).toEqual([]);
  await browser.close();
});
