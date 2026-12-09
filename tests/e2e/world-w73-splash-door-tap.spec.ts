/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W73 (S-78e6a68, S-56477d6) in the real client, world v2:
 * 1) running through a ford kicks up water drops round the feet; standing still does not (the QA sim does not step in
 *    real time, so the test holds the run's velocity and steps the position; the rule itself: tests/world-w73-splash);
 * 2) the RU kid map shortens crowded / edge door names («Галеон») and keeps every name inside the map; a tap on a
 *    short name shows the full name for 2 s and does not start a walk.
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w73-splash-956x440.png, world-w73-door-full-956x440.png.
 */
const FORD = { x: 248.34, z: -43.78, ux: 0.28, uz: 0.96 }; // lake_outflow ford (W71), same on every seed

test('drops round the feet when running through a ford', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    Object.assign(tf.state.player.position, { x: s.x, y: tf.game.heightAt(s.x, s.z) + 1, z: s.z });
    for (let i = 0; i < 10; i++) tf.tick(0.05);
  }, FORD);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(1500);
  const still = await page.evaluate(() => (window as any).__tfCrocRipples.splash.thrown);
  await page.waitForTimeout(1000);
  const still2 = await page.evaluate(() => (window as any).__tfCrocRipples.splash.thrown);
  expect(still2).toBe(still); // standing in the ford: no drops (the W71 wake only)
  // run across the ford toward the bank (mid-river is thigh-deep: no drops; the shallower half splashes)
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    const ax = -s.uz;
    const az = s.ux;
    tf.command({ type: 'look', yaw: Math.atan2(ax, az), pitch: -0.35 });
    // the QA sim does not step in real time and the touch input zeroes the stick between steps, so the test holds the
    // run the renderer reads: the hero's velocity and the position stepped along it
    const v = 1.2; // slow, so the headless frames (slow, dt capped) still see a run and the shallows last
    const p = tf.state.player;
    let last = performance.now();
    (window as any).__w73run = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      p.velocity.x = ax * v;
      p.velocity.z = az * v;
      p.position.x += ax * v * dt;
      p.position.z += az * v * dt;
      p.position.y = tf.game.heightAt(p.position.x, p.position.z) + 1;
    }, 30);
  }, FORD);
  await page.waitForFunction(() => { const sp = (window as any).__tfCrocRipples.splash; return sp.thrown >= 4 && sp.live > 0; }, null, { timeout: 30_000 });
  const run = await page.evaluate(() => ({ ...(window as any).__tfCrocRipples.splash, p: { ...(window as any).__tf.state.player.position } }));
  await page.screenshot({ path: 'docs/shots/world-w73-splash-956x440.png' });
  await page.evaluate(() => {
    clearInterval((window as any).__w73run);
    const p = (window as any).__tf.state.player;
    p.velocity.x = p.velocity.z = 0;
  });
  console.log('W73 splash', still, still2, JSON.stringify(run));
  expect(run.thrown).toBeGreaterThanOrEqual(4);
  expect(run.depth).toBeLessThanOrEqual(0.6); // ankle- to knee-deep: the drops; mid-river (0.9 m) only the wake
  await browser.close();
});

test('RU kid map: tap a short door name → the full name for 2 s, no walk', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__tf?.state, null, { timeout: 60_000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
  });
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    return { short: c.dataset.doorShort ?? '', off: c.dataset.doorOffEdge, boxes: JSON.parse(c.dataset.doorShortBoxes ?? '[]'), r: [r.left, r.top, r.width], tap: c.dataset.tap ?? '' };
  });
  console.log('W73 map', JSON.stringify(d));
  expect(d.off).toBe('0');
  const gal = d.boxes.find((b: any[]) => b[0] === 'sunken_galleon') ?? d.boxes[0];
  expect(gal).toBeTruthy();
  const side = Math.max(200, Math.min(440 - 28, 956 - 28));
  const k = d.r[2] / side;
  await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    (window as any).__log = [];
    new MutationObserver(() => (window as any).__log.push([Math.round(performance.now()), c.dataset.doorShort])).observe(c, { attributes: true, attributeFilter: ['data-door-short'] });
  });
  await tap(cdp, { x: d.r[0] + ((gal[1] + gal[3]) / 2) * k, y: d.r[1] + ((gal[2] + gal[4]) / 2) * k });
  // headless map frames are slow (~0.85 s) and so is the tap: judge by the record of every redraw of the short list
  await page.waitForFunction((id) => {
    const log: [number, string][] = (window as any).__log;
    const i = log.findIndex((e) => !e[1].split(',').includes(id));
    return i >= 0 && log.slice(i + 1).some((e) => e[1].split(',').includes(id));
  }, gal[0], { timeout: 8000 });
  const after = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { full: c.dataset.doorFull, tap: c.dataset.tap ?? '', open: !(document.getElementById('mapV2') as HTMLElement).hidden, log: (window as any).__log as [number, string][] };
  });
  console.log('W73 tap', JSON.stringify(after));
  expect(after.full).toBe(gal[0]);
  const i = after.log.findIndex((e) => !e[1].split(',').includes(gal[0]));
  const back = after.log.slice(i + 1).find((e) => e[1].split(',').includes(gal[0]))!;
  const shown = back[0] - after.log[i]![0];
  expect(shown).toBeGreaterThanOrEqual(1800); // the full name stayed ~2 s (plus a frame)
  expect(shown).toBeLessThan(3500);
  expect(after.tap).toBe(d.tap); // no walk started
  expect(after.open).toBe(true);
  // the shot: the CDP tap is too slow for the 2 s window, so a dispatched pointerdown on the same spot, then the picture
  await page.evaluate((p) => {
    const c = document.getElementById('mapV2Canvas')!;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
  }, { x: d.r[0] + ((gal[1] + gal[3]) / 2) * k, y: d.r[1] + ((gal[2] + gal[4]) / 2) * k });
  await page.screenshot({ path: 'docs/shots/world-w73-door-full-956x440.png' });
  await browser.close();
});
