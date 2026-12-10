import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Riding on the anatomical horse: mounted hero, tack art, gallop; no page errors. */
test('ride the anatomical horse', async () => {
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
  await page.waitForTimeout(5000);
  await page.evaluate(() => {
    const tf = (window as any).__tf; const h = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
    h.x = 41.2; h.z = 40.8; h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  await page.waitForTimeout(2500);
  const mounted = await page.evaluate(() => (window as any).__tf.state.horses.some((h: any) => h.mounted));
  console.log('mounted', mounted);
  await page.screenshot({ path: 'docs/shots/lead-ride-stand-956x440.png' });
  // side view with the free camera: the hips must sit ON the saddle, not inside the horse
  await page.evaluate(() => {
    const tf = (window as any).__tf; const p = tf.state.player.position; const y = p.y;
    tf.camAt([p.x + 4.2, y + 0.4, p.z], [p.x, y - 0.2, p.z]);
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/lead-ride-side-956x440.png' });
  await page.evaluate(() => (window as any).__tf.camAt(null));
  await page.evaluate(() => { (window as any).__walk = setInterval(() => (window as any).__tf.command({ type: 'move', x: 0, z: 1, sprint: true }), 50); });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/lead-ride-gallop-956x440.png' });
  console.log(JSON.stringify(await page.evaluate(() => ({ a: (window as any).__tfHorseAnatomy, t: (window as any).__tfTack }))));
  expect(mounted).toBe(true);
  expect(errs).toEqual([]);
  await browser.close();
});
