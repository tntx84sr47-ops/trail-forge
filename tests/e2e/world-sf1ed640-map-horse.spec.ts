/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * S-f1ed640: the child map shows the tamed horse and one button that always does something — «Call my horse» within
 * the 160 m call range (existing callHorse), «To my horse» (walk there) beyond it. Real taps, 956x440 emulated touch.
 * Shots: docs/shots/world-sf1ed640-{call,walk}-956x440.png
 */
test('S-f1ed640: child map horse button — call when near, walk when far', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?gpu=1');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  const ok = await page.evaluate(() => {
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.childMode = true;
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
  await expect(page.locator('#mapHorse')).toBeVisible();
  await expect(page.locator('#mapHorse')).toHaveAttribute('data-act', 'call');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-sf1ed640-call-956x440.png' });
  await tap(cdp, await centerOf(page, '#mapHorse'), 70);
  await expect
    .poll(() => page.evaluate(() => { const s = (window as any).__tf.state; const h = s.horses.find((x: any) => x.tamed); return Math.hypot(h.x - s.player.position.x, h.z - s.player.position.z); }), { timeout: 8000 })
    .toBeLessThan(20);
  await expect(page.locator('#mapV2')).toBeHidden({ timeout: 5000 });

  // far away: the button walks to the horse instead
  const far = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const s = tf.state;
    const vs = s.villages.map((x: any) => x.center);
    let best = [vs[0], vs[0]];
    for (const a of vs) for (const b of vs) if (Math.hypot(a.x - b.x, a.z - b.z) > Math.hypot(best[0].x - best[1].x, best[0].z - best[1].z)) best = [a, b];
    const h = s.horses.find((x: any) => x.tamed);
    h.x = best[0].x;
    h.z = best[0].z;
    const p = s.player.position;
    p.x = best[1].x + 2;
    p.z = best[1].z + 2;
    p.y = tf.game.heightAt(p.x, p.z) + 1;
    return Math.hypot(h.x - p.x, h.z - p.z);
  });
  expect(far, 'the two farthest villages are beyond the 160 m call range').toBeGreaterThan(170);
  await openMap();
  await expect(page.locator('#mapHorse')).toHaveAttribute('data-act', 'walk');
  await expect(page.locator('#mapHorse')).toHaveText(/To my horse|К лошади/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-sf1ed640-walk-956x440.png' });
  await tap(cdp, await centerOf(page, '#mapHorse'), 70);
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.walkTarget), { timeout: 5000 }).toBeTruthy();
  await browser.close();
});
