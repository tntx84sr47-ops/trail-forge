/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W65 (S-895ddee, S-4121246, S-e5410d5) in the real client, child mode, world v2:
 * 1) the ferry wait labels (the kid pill too) do not cover a village / camp / pool name;
 * 2) «🏊 Go swimming» does not cover the 🏊 mark it walks to (nor «Go to the goal»);
 * 3) standing on the diving stone shows «🏊 Jump in!».
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w65-map-boxes-956x440.png, world-w65-jump-in-956x440.png.
 */
const over = (a: number[], b: number[]) => a[0]! < b[2]! && a[2]! > b[0]! && a[1]! < b[3]! && a[3]! > b[1]!;

test('kid map labels and buttons keep clear; «Jump in!» on the stone', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { ferry: JSON.parse(c.dataset.ferryBoxes || '[]'), labels: JSON.parse(c.dataset.labelBoxes || '[]'), kid: c.dataset.ferryKid };
  });
  console.log('W65 ferry', JSON.stringify(d.ferry), 'kid', d.kid);
  expect(d.ferry.length).toBe(2);
  for (const f of d.ferry) for (const l of d.labels) expect(over(f, l), `${f} vs ${l}`).toBe(false);
  expect(over(d.ferry[0], d.ferry[1])).toBe(false);
  // the swim button vs the pool mark (screen rects) and the goal button
  const r = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const cr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const k = cr.width / side;
    const pb = JSON.parse(c.dataset.poolBox || 'null') as number[] | null;
    const rect = (id: string) => {
      const e = document.getElementById(id)!;
      if (e.style.display === 'none') return null;
      const b = e.getBoundingClientRect();
      return [b.left, b.top, b.right, b.bottom];
    };
    return {
      spot: document.getElementById('mapGoSwim')!.dataset.spot,
      swim: rect('mapGoSwim'),
      pool: pb && [cr.left + pb[0]! * k, cr.top + pb[1]! * k, cr.left + pb[2]! * k, cr.top + pb[3]! * k],
      others: ['mapGoGoal', 'mapHorse', 'mapV2ToV1', 'mapV1ToV2'].map((id) => (document.getElementById(id) ? rect(id) : null)).filter(Boolean),
    };
  });
  console.log('W65 swim', JSON.stringify(r));
  expect(r.swim).not.toBeNull();
  expect(r.pool).not.toBeNull();
  expect(over(r.swim!, r.pool!)).toBe(false);
  for (const o of r.others) expect(over(r.swim!, o as number[])).toBe(false);
  await page.screenshot({ path: 'docs/shots/world-w65-map-boxes-956x440.png' });
  // close the map, stand on the diving stone
  const cb = (await page.locator('#mapV2Close').boundingBox())!;
  await tap(cdp, { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 });
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 5_000 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    Object.assign(tf.state.player.position, { x: 614.18 + 0.83 * 0.5, y: tf.game.heightAt(614.18, 425.3) + 4, z: 425.3 - 0.55 * 0.5 });
    for (let i = 0; i < 30; i++) tf.tick(0.05);
  });
  await page.waitForFunction(() => !(document.getElementById('tf-dive') as HTMLElement).hidden, null, { timeout: 10_000 });
  await expect(page.locator('#tf-dive')).toContainText(/Jump in!|Прыгай в воду!/);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/world-w65-jump-in-956x440.png' });
  // off the lip: the chip goes
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    Object.assign(tf.state.player.position, { x: 612.66 - 0.83 * 1.2, z: 426.31 + 0.55 * 1.2 });
    for (let i = 0; i < 60; i++) tf.tick(0.05);
  });
  await page.waitForFunction(() => (document.getElementById('tf-dive') as HTMLElement).hidden, null, { timeout: 10_000 });
  await browser.close();
});
