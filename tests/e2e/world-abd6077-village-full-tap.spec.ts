/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD S-abd6077: on the kid map (world v2) a crowded village name drops «village» (W72). A tap on that short name now
 * shows the full name for 2 s on a soft card, like the door names (W73), and starts no walk. Grown-ups' maps keep full
 * names, so there is nothing to tap there. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-abd6077-village-full-956x440.png.
 */
test('kid map: tap a short village name → the full name for 2 s, no walk', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(2500);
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
    return { short: c.dataset.villageShort ?? '', boxes: JSON.parse(c.dataset.villageShortBoxes ?? '[]'), r: [r.left, r.top, r.width], tap: c.dataset.tap ?? '', full: c.dataset.villageFull ?? '' };
  });
  console.log('abd6077 map', JSON.stringify(d));
  expect(d.boxes.length).toBeGreaterThan(0);
  expect(d.boxes.map((b: any[]) => b[0]).join(',')).toBe(d.short);
  expect(d.full).toBe('');
  const v = d.boxes[0];
  const side = Math.max(200, Math.min(440 - 28, 956 - 28));
  const k = d.r[2] / side;
  const at = { x: d.r[0] + ((v[1] + v[3]) / 2) * k, y: d.r[1] + ((v[2] + v[4]) / 2) * k };
  await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    (window as any).__log = [];
    new MutationObserver(() => (window as any).__log.push([Math.round(performance.now()), c.dataset.villageFull ?? ''])).observe(c, { attributes: true, attributeFilter: ['data-village-full'] });
  });
  await tap(cdp, at);
  // headless map frames are slow: judge by the record of every redraw (full name on, then off again)
  await page.waitForFunction((id) => {
    const log: [number, string][] = (window as any).__log;
    const i = log.findIndex((e) => e[1].split(',').includes(id));
    return i >= 0 && log.slice(i + 1).some((e) => !e[1].split(',').includes(id));
  }, v[0], { timeout: 8000 });
  const after = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { tapped: c.dataset.villageTap, tap: c.dataset.tap ?? '', open: !(document.getElementById('mapV2') as HTMLElement).hidden, log: (window as any).__log as [number, string][] };
  });
  console.log('abd6077 tap', JSON.stringify(after));
  expect(after.tapped).toBe(v[0]);
  const i = after.log.findIndex((e) => e[1].split(',').includes(v[0]));
  const off = after.log.slice(i + 1).find((e) => !e[1].split(',').includes(v[0]))!;
  const shown = off[0] - after.log[i]![0];
  expect(shown).toBeGreaterThanOrEqual(1500); // ~2 s (the first redraw after the tap may come a frame late)
  expect(shown).toBeLessThan(3500);
  expect(after.tap).toBe(d.tap); // no walk started
  expect(after.open).toBe(true);
  // the shot: a dispatched pointerdown on the same spot (the CDP tap is slow), then the picture inside the 2 s
  await page.evaluate((p) => {
    const c = document.getElementById('mapV2Canvas')!;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
  }, at);
  await page.screenshot({ path: 'docs/shots/world-abd6077-village-full-956x440.png' });
  await browser.close();
});
