/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W58 (S-ebd4170): dungeon-door names on the v2 map keep off the other names — «Sunken Galleon» moves off «Swimming hole» (W57).
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w58-map-door-labels-956x440.png (zoomed in near the pool).
 */
test('dungeon names keep off the swimming hole', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    // stand 60 m west of the pool so the zoomed map shows it
    const x = 551;
    const z = 427;
    Object.assign(tf.state.player.position, { x, y: tf.game.heightAt(x, z) + 1, z });
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await expect.poll(() => page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.pool)).toBe('611,427');
  const labels = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.doorLabels ?? '');
  console.log('W58', labels);
  expect(labels.split(';').length).toBeGreaterThan(3);
  // the galleon by the pool: no longer in the default spot right under its arch (that is where «Swimming hole» is)
  const gal = labels.split(';').find((x) => /galleon|sunken/i.test(x));
  expect(gal, labels).toBeTruthy();
  expect(gal!.split(':')[1]).not.toBe('0,14');
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world-w58-map-door-labels-956x440.png' });
  await browser.close();
});
