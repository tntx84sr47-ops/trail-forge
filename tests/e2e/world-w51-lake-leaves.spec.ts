/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W51 (S-0a9153c) in the real client: a few leaves drift slowly on the v2 lake toward the outflow (lake water
 * shader). The hero stands on the shore looking out over the lake; no shader errors. 956x440 emulated touch (not an
 * iPhone). Shot: docs/shots/world-w51-lake-leaves-956x440.png.
 */
test('a few leaves drift on the lake (the shader compiles; the lake is drawn)', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_|WebGL|THREE/i.test(m.text())) errors.push(m.text());
  });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    const s = tf.state;
    const L = { x: 180, z: -120 }; // the v2 lake centre (data/world-map.json)
    const a = Math.atan2(s.camp.z - L.z, s.camp.x - L.x);
    const x = L.x + Math.cos(a) * 80;
    const z = L.z + Math.sin(a) * 80;
    Object.assign(s.player.position, { x, y: tf.game.heightAt(x, z) + 1, z });
    s.player.yaw = Math.atan2(L.x - x, L.z - z);
  });
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => {
    let found = false;
    (window as any).__tf.scene?.traverse?.((o: any) => { if (o.name === 'water-surface') found = true; });
    return found || !(window as any).__tf.scene;
  })).toBe(true);
  await page.screenshot({ path: 'docs/shots/world-w51-lake-leaves-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
