/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W50 (S-913dac5) in the real client: on the child's world map (v2) a tap on Adam's badge walks the child to
 * stand beside Adam (2 m short of him), like the horse button. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w50-map-companion-tap-956x440.png (the map with Adam's badge, just before the tap).
 */
test('a tap on a companion badge walks the child to them', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(2000);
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
  // Adam wandered 120 m off: hold him there
  const adam = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const a = { x: p.x + 100, z: p.z + 70 };
    const put = () => {
      Object.assign(tf.state.companion, { x: a.x, z: a.z, carried: false });
      (window as any).__w50 = requestAnimationFrame(put);
    };
    put();
    return { ...a, px: p.x, pz: p.z };
  });
  await page.waitForFunction(() => /adam:/.test(document.getElementById('mapV2Canvas')!.dataset.companionHits ?? ''), null, { timeout: 15_000 });
  const at = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const m = /adam:(-?\d+),(-?\d+)/.exec(c.dataset.companionHits!)!;
    const r = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: r.left + (Number(m[1]) * r.width) / side, y: r.top + (Number(m[2]) * r.height) / side };
  });
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-w50-map-companion-tap-956x440.png' });
  await tap(cdp, at);
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.companionTap === 'adam', null, { timeout: 5000 });
  const to = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.tap!.split(',').map(Number));
  const d = Math.hypot(adam.x - adam.px, adam.z - adam.pz);
  const want = { x: adam.x - ((adam.x - adam.px) / d) * 2, z: adam.z - ((adam.z - adam.pz) / d) * 2 };
  console.log('W50', JSON.stringify({ to, want }));
  expect(Math.hypot(to[0]! - want.x, to[1]! - want.z)).toBeLessThan(2.5);
  // the map closes and the walk is on
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await browser.close();
});
