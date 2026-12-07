/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tapExactly } from './helpers/touch';

/** LEAD (found by the g38 audit): arming a kit (house, warehouse, ...) showed TWO construction bars in the same spot — the piece bar
 *  (#tf-piece-bar) covered the kit bar (#w1-kitbar), so the visible Place put one foundation instead of the kit. Now exactly one bar
 *  is up at a time and its buttons are what a real finger hits: kit armed → kit bar only; a single piece selected → piece bar only. */
test('kit bar and piece bar are never up together; real taps hit the one that is', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const t = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap', 'iron', 'brick', 'clay', 'hide']) t.state.inventory.push({ id, qty: 400 });
    t.state.quests.scenes.length = 0;
    if (t.state.story) t.state.story.card = null;
    t.command({ type: 'openPanel', panel: 'build' });
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
  });
  await page.waitForTimeout(900);
  const up = () => page.evaluate(() => ({
    kit: !!(document.getElementById('w1-kitbar') as HTMLElement | null) && !(document.getElementById('w1-kitbar') as HTMLElement).hidden,
    piece: !!(document.getElementById('tf-piece-bar') as HTMLElement | null) && !(document.getElementById('tf-piece-bar') as HTMLElement).hidden,
  }));

  // 1) a kit: tap the House card, close the Build window
  await page.evaluate(() => document.querySelector('[data-w1-kit="house"]')?.scrollIntoView({ block: 'center', inline: 'center' }));
  await page.waitForTimeout(250);
  await tapExactly(page, cdp, '[data-w1-kit="house"]', 70);
  await page.waitForTimeout(400);
  await page.evaluate(() => (document.querySelector('.panel [data-x], .pn-x') as HTMLElement | null)?.click());
  await page.waitForTimeout(900);
  expect(await up(), 'kit armed: kit bar only').toEqual({ kit: true, piece: false });
  const rot0 = await page.evaluate(() => (window as any).__tf.state.build.rot);
  await tapExactly(page, cdp, '[data-w1k="rot"]', 70);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__tf.state.build.rot), 'real tap on the kit bar rotates').not.toBe(rot0);
  await page.screenshot({ path: 'docs/shots/lead-kitbar-single-kit-956x440.png' });
  await tapExactly(page, cdp, '[data-w1k="off"]', 70);
  await page.waitForTimeout(600);
  expect(await up(), 'cancelled: no bar').toEqual({ kit: false, piece: false });

  // 2) a single piece: select the foundation directly
  await page.evaluate(() => (window as any).__tf.command({ type: 'buildSelect', id: 'foundation' }));
  await page.waitForTimeout(500);
  await page.evaluate(() => (document.querySelector('.panel [data-x], .pn-x') as HTMLElement | null)?.click()); // the piece bar shows once the Build window is closed
  await page.waitForTimeout(900);
  expect(await up(), 'piece selected: piece bar only').toEqual({ kit: false, piece: true });
  const rotP = await page.evaluate(() => (window as any).__tf.state.build.rot);
  await tapExactly(page, cdp, '[data-pa="rot"]', 70);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__tf.state.build.rot), 'real tap on the piece bar rotates').not.toBe(rotP);
  await page.screenshot({ path: 'docs/shots/lead-kitbar-single-piece-956x440.png' });
  await browser.close();
});
