/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W52 (S-1f24c6b) in the real client: on the v2 world map, the hero standing at the camp gets «You» placed off
 * the «Camp» name (W34 placeLabel, as on the v1 map), not on top of it. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w52-map-you-label-956x440.png (zoomed in on the camp).
 */
test('v2 map: «You» at the camp keeps off «Camp»', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    const c = tf.state.camp;
    Object.assign(tf.state.player.position, { x: c.x + 0.5, y: tf.game.heightAt(c.x + 0.5, c.z) + 1, z: c.z });
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden && !!document.getElementById('mapV2Canvas')!.dataset.you, null, { timeout: 10_000 });
  const you = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.you!.split(',').map(Number));
  console.log('W52 you offset', you);
  // the old spot was straight below (0, 16) — right on «Camp» (drawn 14 px below the camp star)
  expect(you[1]! < 0 || Math.abs(you[0]!) > 8).toBe(true);
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world-w52-map-you-label-956x440.png' });
  await browser.close();
});
