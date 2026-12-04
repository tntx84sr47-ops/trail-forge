/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { launch, tap, touch, centerOf } from './helpers/touch';

/**
 * G01: the first playable route on one phone-sized screen (956x440, real CDP touches, SwiftShader):
 * aim + gather (hold Action) -> physical pile -> pickup by walking onto it -> craft (craft map) -> build a crate ->
 * put goods into it -> save and reload. Teleports and the material top-up are labelled setup, not player input.
 * Writes docs/qa/g01-route.json with the state before/after each step.
 */
const VP = { width: 956, height: 440 };
const tf = <T>(page: Page, fn: (t: any) => T): Promise<T> => page.evaluate(`(${fn.toString()})(window.__tf)`) as Promise<T>;
const qtyOf = (page: Page, id: string): Promise<number> =>
  page.evaluate((i) => (window as any).__tf.state.inventory.filter((s: any) => s.id === i).reduce((a: number, s: any) => a + s.qty, 0) as number, id);
const log: Record<string, unknown>[] = [];
const snap = (page: Page, step: string) =>
  tf(page, (t) => ({
    bag: Object.fromEntries(t.state.inventory.map((s: any) => [s.id, 0]).map(([k]: [string]) => [k, t.state.inventory.filter((s: any) => s.id === k).reduce((a: number, s: any) => a + s.qty, 0)])),
    drops: (t.state.drops ?? []).length,
    builds: t.state.builds.length,
    panel: t.state.panel,
  })).then((s) => void log.push({ step, ...s }));

async function tapSel(page: Page, cdp: any, sel: string, hold = 70) {
  await page.waitForSelector(sel, { timeout: 30_000, state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center', inline: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp, await centerOf(page, sel), hold);
  await page.waitForTimeout(350);
}

test('G01: spawn -> gather -> pickup -> craft -> build -> store -> reload, by touch', async () => {
  test.setTimeout(600_000);
  const { browser, context, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await tf(page, (t) => (t.state.quests.scenes.length = 0));
  await snap(page, 'start');

  // 1. aim + gather: stand 4.5 m from a tree facing it, hold Action until the first pile pops out.
  const setup = await page.evaluate(() => {
    const t = (window as any).__tf;
    const st = t.state;
    const node = st.resources.find((r: any) => r.kind === 'tree');
    st.player.position.x = node.x + 4.5;
    st.player.position.z = node.z;
    st.player.position.y = t.heightAt(node.x + 4.5, node.z) + 0.1;
    t.command({ type: 'look', yaw: Math.atan2(node.x - st.player.position.x, node.z - st.player.position.z), pitch: -0.1 });
    for (const r of st.resources) if (r !== node) r.x += 600;
    st.hotbar[0] = 'axe';
    st.hotbarIndex = 0;
    st.drops = [];
    return { wood: st.inventory.filter((s: any) => s.id === 'wood').reduce((a: number, s: any) => a + s.qty, 0) as number };
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/g01-1-aim-956x440.png' });
  const action = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ ...action, id: 1 }]);
  await page.waitForFunction(() => ((window as any).__tf.state.drops ?? []).length > 0, null, { timeout: 120_000, polling: 100 });
  await touch(cdp, 'touchEnd', []);
  await snap(page, 'pile-on-ground');
  expect(await qtyOf(page, 'wood'), 'the hit itself does not fill the bag').toBe(setup.wood);
  await page.screenshot({ path: 'docs/shots/g01-2-pile-956x440.png' });

  // 2. physical pickup: the bag grows only when the player stands on the pile, once.
  const pile = await tf(page, (t) => ({ ...t.state.drops[0] }));
  await page.evaluate((d: any) => {
    const t = (window as any).__tf;
    t.state.player.position.x = d.x;
    t.state.player.position.z = d.z;
    t.state.player.position.y = t.heightAt(d.x, d.z) + 0.1;
  }, pile);
  await page.waitForFunction((id) => !((window as any).__tf.state.drops ?? []).some((x: any) => x.id === id), pile.id, { timeout: 15_000 });
  await page.waitForTimeout(800);
  expect(await qtyOf(page, 'wood'), 'exactly the pile quantity, no duplicate pickup').toBe(setup.wood + pile.qty);
  await snap(page, 'picked-up');

  // 3. setup (labelled): enough materials for a plank and a crate.
  await tf(page, (t) => {
    for (const id of ['wood', 'stone', 'fiber', 'rope', 'plank']) {
      const s = t.state.inventory.find((x: any) => x.id === id);
      if (s) s.qty = Math.max(s.qty, 40);
      else t.state.inventory.push({ id, qty: 40 });
    }
    t.state.craftQueue.length = 0;
    t.command({ type: 'openPanel', panel: 'craftmap' });
  });
  await page.waitForSelector('#cmView');
  await page.waitForTimeout(400);
  await tapSel(page, cdp, '#cmCenter');
  await tapSel(page, cdp, '[data-cm="craft_plank"]');
  await page.waitForSelector('#cmCard:not([hidden])');
  const plank0 = await qtyOf(page, 'plank');
  await page.screenshot({ path: 'docs/shots/g01-3-craft-card-956x440.png' });
  await tapSel(page, cdp, '[data-cm-make]');
  await expect.poll(() => qtyOf(page, 'plank'), { timeout: 120_000, intervals: [1000] }).toBeGreaterThan(plank0);
  await snap(page, 'crafted-plank');
  await tapSel(page, cdp, '.cm-close');
  await expect.poll(() => tf(page, (t) => t.state.panel), { timeout: 5000 }).toBeFalsy();

  // 4. build a crate by the build panel and the place button.
  await tf(page, (t) => {
    const st = t.state;
    st.player.position.y = t.heightAt(st.player.position.x, st.player.position.z) + 0.1;
    t.command({ type: 'look', yaw: 0.6, pitch: -0.1 });
    t.command({ type: 'openPanel', panel: 'build' });
  });
  await tapSel(page, cdp, '[data-b="crate"]');
  let placed = false;
  const n0 = await tf(page, (t) => t.state.builds.length);
  for (let i = 0; i < 6 && !placed; i++) {
    await page.evaluate((i) => {
      const t = (window as any).__tf;
      const p = t.state.player.position;
      p.x += i * 5;
      p.y = t.heightAt(p.x, p.z) + 0.1;
    }, i ? 1 : 0);
    await page.waitForTimeout(500);
    await tapSel(page, cdp, '[data-ba="place"]');
    placed = (await tf(page, (t) => t.state.builds.length)) > n0;
  }
  expect(placed, 'a crate was placed by the Place button').toBe(true);
  expect(await tf(page, (t) => t.state.builds.length), 'exactly one piece').toBe(n0 + 1);
  await snap(page, 'crate-built');
  await page.screenshot({ path: 'docs/shots/g01-4-build-panel-956x440.png' });
  await tapSel(page, cdp, '[data-ba="cancel"]');
  await tf(page, (t) => t.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/g01-4-built-956x440.png' });

  // 5. storage: the chip next to the crate opens the sheet, put wood in; bag + crate keep the same total.
  const crate = await tf(page, (t) => ({ ...t.state.builds.filter((b: any) => b.id === 'crate' && !b.native).slice(-1)[0] }));
  await page.evaluate((c: any) => {
    const t = (window as any).__tf;
    t.state.player.position.x = c.x + 1.5;
    t.state.player.position.z = c.z;
    t.state.player.position.y = t.heightAt(c.x + 1.5, c.z) + 0.1;
  }, crate);
  await page.waitForSelector('#w1-crate-chip:not([hidden])', { timeout: 20_000 });
  const totalBefore = await qtyOf(page, 'wood');
  await tapSel(page, cdp, '#w1-crate-chip');
  await page.waitForFunction(() => !document.getElementById('w1-crate')!.hidden, null, { timeout: 10_000 });
  await tapSel(page, cdp, '[data-w1-qty="all"]');
  await tapSel(page, cdp, '[data-w1-put="wood"]');
  await page.waitForTimeout(600);
  const inCrate = await tf(page, (t) => {
    const b = t.state.builds.filter((x: any) => x.id === 'crate' && !x.native).slice(-1)[0];
    return (b?.store?.slots ?? []).filter((s: any) => s.id === 'wood').reduce((a: number, s: any) => a + s.qty, 0) as number;
  });
  const bagAfter = await qtyOf(page, 'wood');
  expect(inCrate).toBeGreaterThan(0);
  expect(bagAfter + inCrate, 'no wood lost or duplicated').toBe(totalBefore);
  await snap(page, 'stored');
  await page.screenshot({ path: 'docs/shots/g01-5-stored-956x440.png' });
  await tapSel(page, cdp, '[data-w1-close]');

  // 6. save + reload: the crate and its contents are back.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(1000);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as any).__tf.state.builds.some((b: any) => b.id === 'crate' && !b.native), null, { timeout: 30_000 });
  const after = await tf(page, (t) => {
    const b = t.state.builds.filter((x: any) => x.id === 'crate' && !x.native).slice(-1)[0];
    return { crates: t.state.builds.filter((x: any) => x.id === 'crate' && !x.native).length, wood: (b?.store?.slots ?? []).filter((s: any) => s.id === 'wood').reduce((a: number, s: any) => a + s.qty, 0) as number };
  });
  expect(after.wood, 'crate contents survive a reload').toBe(inCrate);
  log.push({ step: 'reloaded', ...after });
  await page.screenshot({ path: 'docs/shots/g01-6-reloaded-956x440.png' });
  writeFileSync('docs/qa/g01-route.json', JSON.stringify(log, null, 1));
  expect(await page.evaluate(() => (window as any).__tfWire.errors)).toEqual([]);
  await context.close();
  await browser.close();
});
