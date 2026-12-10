import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The anatomical horse bends its knees when it walks (legs split at the knee, lower part folds back on the forward swing). */
test('horse knees bend while walking', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.command({ type: 'callHorse' });
  });
  await page.waitForTimeout(5000);
  await page.evaluate(() => {
    const tf = (window as any).__tf; const p = tf.state.player.position; const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
    p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1; tf.state.player.yaw = 0;
    (window as any).__hx = 40 - 3.6; (window as any).__hz = 42.2;
    setInterval(() => { hr.x = (window as any).__hx; hr.z = (window as any).__hz; hr.y = tf.game.heightAt(hr.x, hr.z); (window as any).__hz += 0.045; p.z = 40 + 0 * 1; }, 16);
  });
  const flex: number[] = [];
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(450);
    flex.push(await page.evaluate(() => (window as any).__tfHorseAnatomy.maxFlex));
    if (i === 3) await page.screenshot({ path: 'docs/shots/lead-horse-knees-956x440.png' });
  }
  console.log('knee flex samples', JSON.stringify(flex.map((x) => Math.round(x * 100) / 100)));
  expect(flex[flex.length - 1]).toBeGreaterThan(0.1); // the knees really fold while the horse walks
  expect(errs).toEqual([]);
  await browser.close();
});
