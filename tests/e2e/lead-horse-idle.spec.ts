import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** A ridden horse that stands still stands still: legs at rest, no trot cycle (owner: "standing, it still runs"). */
test('mounted horse standing does not run', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    tf.command({ type: 'callHorse' });
  });
  await page.waitForTimeout(4500);
  await page.evaluate(() => {
    const tf = (window as any).__tf; const h = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
    h.x = 41.2; h.z = 40.8; h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  await page.waitForTimeout(2500);
  // sample the front-left leg pivot angle over time through the knee-flex counter: it must stay ~0 while standing
  const a = await page.evaluate(() => (window as any).__tfHorseAnatomy.maxFlex);
  await page.evaluate(() => { (window as any).__tfHorseAnatomy.maxFlex = 0; });
  await page.waitForTimeout(3000);
  const b = await page.evaluate(() => (window as any).__tfHorseAnatomy.maxFlex);
  console.log('maxFlex before reset', a, 'while standing mounted', b);
  expect(await page.evaluate(() => (window as any).__tf.state.horses.some((h: any) => h.mounted))).toBe(true);
  expect(b).toBeLessThan(0.05);
  expect(errs).toEqual([]);
  await browser.close();
});
