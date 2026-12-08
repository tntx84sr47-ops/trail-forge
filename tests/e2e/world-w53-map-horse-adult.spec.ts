/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * WORLD W53 (S-21f5c5c): the adult world map shows the tamed horse too, with a smaller «Call my horse» within the 160 m
 * call range (walking there by map stays child-only: no button beyond it). Real taps, 956x440 emulated touch (not an
 * iPhone). Shot: docs/shots/world-w53-map-horse-adult-956x440.png
 */
test('adult map: the horse and a small «Call my horse»', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  const ok = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.childMode = false;
    const h = tf.state.horses[0];
    if (!h) return false;
    h.tamed = true;
    const p = tf.state.player.position;
    h.x = p.x + 60;
    h.z = p.z;
    return true;
  });
  expect(ok, 'the world has a horse').toBe(true);
  const openMap = () => page.evaluate(() => window.dispatchEvent(new CustomEvent('tf:map-show', { detail: { x: (window as any).__tf.state.player.position.x, z: (window as any).__tf.state.player.position.z, label: '·' } })));
  await openMap();
  const btn = page.locator('#mapHorse');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('data-act', 'call');
  await expect(btn).toHaveAttribute('data-small', '1');
  const bb = (await btn.boundingBox())!;
  expect(bb.height).toBeLessThan(44); // smaller than the child's 48 px button
  // it does not sit on any other visible map button
  const clash = await page.evaluate(() => {
    const a = document.getElementById('mapHorse')!.getBoundingClientRect();
    return [...document.querySelectorAll('#mapV2 button')]
      .filter((b) => b.id !== 'mapHorse' && (b as HTMLElement).offsetParent && getComputedStyle(b).display !== 'none')
      .map((b) => ({ id: b.id || b.textContent, r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top)
      .map((x) => x.id);
  });
  expect(clash).toEqual([]);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-w53-map-horse-adult-956x440.png' });
  await tap(cdp, await centerOf(page, '#mapHorse'), 70);
  await expect
    .poll(() => page.evaluate(() => { const s = (window as any).__tf.state; const h = s.horses.find((x: any) => x.tamed); return Math.hypot(h.x - s.player.position.x, h.z - s.player.position.z); }), { timeout: 8000 })
    .toBeLessThan(20);
  // beyond the call range an adult gets no button (no map walks for adults)
  await page.evaluate(() => {
    const s = (window as any).__tf.state;
    const h = s.horses.find((x: any) => x.tamed);
    h.x = s.player.position.x + 400;
    h.z = s.player.position.z;
    h.summoned = false;
  });
  await openMap();
  await expect(page.locator('#mapHorse')).toBeHidden();
  await browser.close();
});
