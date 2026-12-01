import { test, expect } from '@playwright/test';
import { launch, tap, swipe, touch, centerOf } from './helpers/touch';

test('H7: fullscreen craft map, readable labels, real-touch drag/pinch/tap, card with Make + Goal', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch();
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    tf.state.inventory.push({ id: 'wood', qty: 20 });
    tf.command({ type: 'openPanel', panel: 'craftmap' });
  });
  await page.waitForSelector('#cmView');
  await page.waitForTimeout(400);

  const layout = await page.evaluate(() => {
    const panel = document.getElementById('panel')!.getBoundingClientRect();
    const hidden = ['thoughtLayer', 'tutorial', 'minimapWrap', 'hotbar', 'combat', 'stickZone', 'lookPad'].map((id) => {
      const el = document.getElementById(id)!;
      return [id, getComputedStyle(el).visibility];
    });
    const lbl = document.querySelector('.cm-lbl') as SVGTextElement;
    const ctm = lbl.getScreenCTM()!;
    const px = parseFloat(getComputedStyle(lbl).fontSize) * ctm.a;
    return { panel: [panel.left, panel.top, panel.width, panel.height], hidden, px, w: innerWidth, h: innerHeight };
  });
  expect(layout.panel).toEqual([0, 0, layout.w, layout.h]);
  for (const [, vis] of layout.hidden) expect(vis).toBe('hidden');
  expect(layout.px).toBeGreaterThanOrEqual(16); // 12 pt

  const scaleOf = () =>
    page.evaluate(() => {
      const m = (document.getElementById('cmWorld') as unknown as SVGGElement).transform.baseVal.consolidate()!.matrix;
      return { a: m.a, e: m.e, f: m.f };
    });
  const s0 = await scaleOf();

  // drag with one finger starting ON a node: must pan, not open a card
  const first = await centerOf(page, '[data-cm]');
  await swipe(cdp, first, { x: first.x - 90, y: first.y + 30 }, 10);
  const s1 = await scaleOf();
  expect(s1.e).toBeLessThan(s0.e - 60);
  expect(s1.f).toBeGreaterThan(s0.f + 15);
  expect(await page.locator('#cmCard').isHidden()).toBe(true);

  // pinch out with two real fingers
  const cx = 420;
  const cy = 200;
  await touch(cdp, 'touchStart', [{ x: cx - 40, y: cy, id: 1 }, { x: cx + 40, y: cy, id: 2 }]);
  for (let i = 1; i <= 10; i++) {
    const d = 40 + i * 14;
    await touch(cdp, 'touchMove', [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }]);
    await new Promise((r) => setTimeout(r, 16));
  }
  await touch(cdp, 'touchEnd', []);
  const s2 = await scaleOf();
  expect(s2.a).toBeGreaterThan(s1.a * 1.5);

  // recentre, then tap the plank node
  await tap(cdp, await centerOf(page, '#cmCenter'));
  await page.waitForTimeout(300);
  const plank = await centerOf(page, '[data-cm="craft_plank"]');
  await tap(cdp, plank);
  await page.waitForSelector('#cmCard:not([hidden])');
  const btns = await page.evaluate(() => {
    const inView = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { ok: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, h: r.height, text: el.textContent };
    };
    return { make: inView(document.querySelector('[data-cm-make]')), goal: inView(document.querySelector('[data-cm-goal]')) };
  });
  expect(btns.make?.ok).toBe(true);
  expect(btns.goal?.ok).toBe(true);
  expect(btns.goal?.text).toContain('Goal');
  expect(btns.make!.h).toBeGreaterThanOrEqual(40);
  await page.screenshot({ path: 'docs/shots/H7-craftmap-card-land.png' });

  await tap(cdp, await centerOf(page, '[data-cm-goal]'));
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__tf.state.craftGoalId)).toBe('plank');
  const q0 = await page.evaluate(() => (window as any).__tf.state.craftQueue.length);
  await tap(cdp, await centerOf(page, '[data-cm-make]'));
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__tf.state.craftQueue.length)).toBeGreaterThan(q0);

  await tap(cdp, await centerOf(page, '.cm-close'));
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBeNull();
  await browser.close();
});
