import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** A horse with the "socks" marking gets white lower legs on the anatomical model. */
test('horse socks', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.command({ type: 'callHorse' });
  });
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const tf = (window as any).__tf; const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
    const ids = tf.state.horseLife?.ids ?? (tf.state.horseLife = { ids: {} }).ids;
    ids[hr.id] = { ...(ids[hr.id] ?? {}), coat: 'bay', marking: 'socks', height: 1.55, build: 0.5 };
    const p = tf.state.player.position;
    p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1; tf.state.player.yaw = 0;
    hr.x = 36.4; hr.z = 42.2; hr.y = tf.game.heightAt(hr.x, hr.z);
    return { id: hr.id, ids: Object.keys(ids).length };
  });
  console.log('socks', JSON.stringify(info));
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/lead-horse-socks-956x440.png' });
  expect((await page.evaluate(() => (window as any).__tfHorseAnatomy)).mounted).toBeGreaterThan(0);
  expect(errs).toEqual([]);
  await browser.close();
});
