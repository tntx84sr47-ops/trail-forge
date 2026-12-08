/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W60 (S-6729546) in the real client: the swimming hole (W56 pool) is warm water. In a gentle world the hero
 * swims there for 30 s, also ducking under, and the air never runs down: the breath bar (#airBar) stays hidden, no bank
 * rescue, the hero stays in the pool (still water at its centre). A «warm water» toast shows on the way in.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w60-warm-pool-956x440.png.
 */
test('the swimming hole is warm: no breath bar after 30 s of swimming', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  const POOL = { x: 611.2, z: 427.28 };
  await page.evaluate((pl) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    const p = tf.state.player.position;
    Object.assign(p, { x: pl.x, y: tf.game.heightAt(pl.x, pl.z) + 1.2, z: pl.z });
  }, POOL);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  const samples: any[] = [];
  for (let k = 0; k < 30; k++) {
    if (k === 15) await page.evaluate(() => (window as any).__tf.command({ type: 'crouch', on: true }));
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      for (let i = 0; i < 20; i++) tf.tick(0.05);
    });
    await page.waitForTimeout(120); // let the HUD frame draw the vitals
    samples.push(
      await page.evaluate((pl) => {
        const tf = (window as any).__tf;
        const p = tf.state.player.position;
        return {
          swimming: !!tf.state.player.swimming,
          breath: tf.state.vitals.breath,
          max: tf.state.vitals.maxBreath,
          bar: !(document.getElementById('airBar') as HTMLElement).hidden,
          off: Math.hypot(p.x - pl.x, p.z - pl.z),
          text: document.body.innerText,
        };
      }, POOL),
    );
    if (k === 1) await page.screenshot({ path: 'docs/shots/world-w60-warm-pool-956x440.png' });
  }
  const warmSeen = samples.some((s) => /тёплая вода|Warm water/i.test(s.text));
  console.log('W60', JSON.stringify(samples.map((s) => [s.swimming, +s.breath.toFixed(2), s.bar, +s.off.toFixed(2)])), 'warm toast', warmSeen);
  for (const s of samples) {
    expect(s.swimming).toBe(true);
    expect(s.bar).toBe(false);
    expect(s.breath).toBeGreaterThanOrEqual(s.max - 0.05);
    expect(s.off).toBeLessThan(3);
  }
  expect(warmSeen).toBe(true);
  await browser.close();
});
