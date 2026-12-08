/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W56 (S-5fcf810) in the real client: the one deep pool on the v2 lake_outflow river — the hero stepping in
 * swims (deep water, W5 river swim), the rest of the river is still a wade. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w56-river-pool-956x440.png (the hero swimming in the pool).
 */
test('the river pool is deep enough to swim', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  // the pool spot, from the same model the game uses (shared/world/model.ts via data/world-map.json): seed-independent
  const POOL = { x: 611.2, z: 427.28 };
  await page.evaluate((pl) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    const p = tf.state.player.position;
    Object.assign(p, { x: pl.x, y: tf.game.heightAt(pl.x, pl.z) + 1.2, z: pl.z });
  }, POOL);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    for (let i = 0; i < 20; i++) tf.tick(0.05);
  });
  const st = await page.evaluate((pl) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    return { swimming: tf.state.player.swimming, depthHere: null, x: p.x, z: p.z, ground: tf.game.heightAt(pl.x, pl.z) };
  }, POOL);
  console.log('W56', JSON.stringify(st));
  expect(st.swimming).toBe(true);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w56-river-pool-956x440.png' });
  await browser.close();
});
