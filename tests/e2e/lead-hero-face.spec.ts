import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Close-up of the hero's sculpted face with each beard (free camera in front of the face). */
const BEARDS = ['none', 'stubble', 'short', 'full'] as const;
test('hero face close-ups with beards', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&castlook=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.state.player.yaw = 0;
  });
  for (const beard of BEARDS) {
    await page.evaluate((beard) => { const tf = (window as any).__tf; tf.state.heroLook = { ...tf.state.heroLook, beard, hairStyle: 'short', gender: 'male', skin: 2 }; }, beard);
    await page.waitForTimeout(2200);
    // the camera goes round the head: front (+z) first
    await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; tf.camAt([p.x, p.y + 0.62, p.z + 1.05], [p.x, p.y + 0.58, p.z]); });
    await page.waitForTimeout(900);
    await page.screenshot({ path: ['none', 'full'].includes(beard) ? `docs/shots/lead-hero-face-${beard}-956x440.png` : `test-results/lead-hero-face-${beard}.png` });
    await page.evaluate(() => (window as any).__tf.camAt(null));
  }
  expect(errs).toEqual([]);
  await browser.close();
});
