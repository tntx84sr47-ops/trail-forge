/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * LR-1 (board S-7506f03) guard: at 956x440 and 844x390, in the tightest states (full vitals open, near the lake, a tree, a village,
 * with a gather bar), no two left-column HUD elements overlap. Chromium + SwiftShader emulation: layout only, not a phone claim.
 */
const LEFT = ['#vitals', '#tf-coins', '.tf-near-dock', '#tf-gather-prof', '#tf-chat-dock', '#gatherBar', '.tf-hint-chip', '.tf-rank-chip'];
const SPOTS = ['camp', 'lake', 'trees', 'village'];

for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) for (const spot of SPOTS) test(`left rail clear @${vp.width}x${vp.height} ${spot}`, async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch(vp, '?jac=0');
  await page.evaluate((spotName) => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; const v = tf.state.vitals; v.hp = v.maxHp * 0.6; v.stamina = v.maxStamina * 0.6; v.thirst = 55; }, 100);
    tf.shotSpot(spotName);
  }, spot);
  await page.waitForTimeout(4000);
  const found = await page.evaluate((sels) => {
    const out: { sel: string; i: number; cls: string; l: number; t: number; r: number; b: number }[] = [];
    for (const sel of sels) [...document.querySelectorAll(sel)].forEach((e, i) => {
      const s = getComputedStyle(e); const b = e.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0' || b.width < 8 || b.height < 8 || b.left > 300) return;
      out.push({ sel, i, cls: String((e as HTMLElement).className).slice(0, 30), l: b.left, t: b.top, r: b.right, b: b.bottom });
    });
    return out;
  }, LEFT);
  console.log(`LR1 ${vp.width}x${vp.height} ${spot}: ` + found.map((f) => `${f.sel}[${f.i}] ${Math.round(f.l)},${Math.round(f.t)}-${Math.round(f.r)},${Math.round(f.b)}`).join(' | '));
  const bad: string[] = [];
  for (let i = 0; i < found.length; i++) for (let j = i + 1; j < found.length; j++) {
    const a = found[i]!, b = found[j]!;
    const inside = (x: typeof a, y: typeof a) => x.l >= y.l - 1 && x.r <= y.r + 1 && x.t >= y.t - 1 && x.b <= y.b + 1;
    if (inside(a, b) || inside(b, a)) continue; // a chip inside its own dock
    if (a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1) bad.push(`${a.sel}[${a.i}] x ${b.sel}[${b.i}]`);
  }
  await page.screenshot({ path: `docs/shots/lr1-left-rail-${vp.width}x${vp.height}-${spot}.png` });
  expect(bad, 'overlapping left-rail elements').toEqual([]);
  await browser.close();
});

/** Stage 3 (S-3d2022c / S-43c97d3): child mode hides the coins row (27 px back for the column) and the bag title shows the coins instead. */
test('child mode: no coins row, coins in the bag title, column shorter (956x440)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); tf.state.coins = 150; setInterval(() => { const v = tf.state.vitals; v.hp = v.maxHp * 0.6; v.stamina = v.maxStamina * 0.6; v.thirst = 55; }, 100); tf.shotSpot('village'); });
  await page.waitForTimeout(3000);
  const adult = await page.evaluate(() => { const b = document.querySelector('#tf-coins')!.getBoundingClientRect(); const d = document.querySelector('.tf-near-dock')?.getBoundingClientRect(); return { coinsH: b.height, dockTop: d?.top ?? -1 }; });
  expect(adult.coinsH).toBeGreaterThan(10);
  await page.evaluate(() => { (window as any).__tf.state.childMode = true; });
  await page.waitForTimeout(2500);
  const kid = await page.evaluate(() => { const c = document.querySelector('#tf-coins') as HTMLElement; const d = document.querySelector('.tf-near-dock')?.getBoundingClientRect(); return { shown: getComputedStyle(c).display !== 'none', dockTop: d?.top ?? -1 }; });
  expect(kid.shown).toBe(false);
  expect(kid.dockTop).toBeLessThan(adult.dockTop - 15);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await expect(page.locator('[data-kid-coins]')).toHaveText(/150/, { timeout: 15_000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/lr1-child-coins-956x440.png' });
  await browser.close();
});
