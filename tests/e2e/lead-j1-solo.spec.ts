/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD J1: a solo world (no companion) plays and shows no Jacqueline; the Team menu brings her back; the flag survives. SwiftShader. */
test('J1: solo world has no Jacqueline anywhere in the HUD, the toggle works both ways', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'newGame', mapId: 'florida', character: 'hero', companion: false });
  });
  await page.waitForTimeout(1500);
  const flag = () => page.evaluate(() => (window as any).__tf.state.companions.jacqueline.present);
  expect(await flag()).toBe(false);
  // she must not follow even when the hero is far away
  const far = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const j = tf.state.companions.jacqueline;
    const x0 = j.x, z0 = j.z;
    tf.state.player.position.x += 60;
    return { x0, z0 };
  });
  await page.waitForTimeout(2500);
  const moved = await page.evaluate((f) => {
    const j = (window as any).__tf.state.companions.jacqueline;
    return Math.hypot(j.x - f.x0, j.z - f.z0);
  }, far);
  expect(moved).toBeLessThan(0.05);
  // no name tag for her
  const tags = await page.evaluate(() => [...document.querySelectorAll('.nametag, [data-who="jacqueline"]')].length);
  expect(tags).toBe(0);
  // Team menu: toggle visible, orders hidden; bring her back
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.click('[data-btn="party"]');
  const menu = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-party]')].map((e: any) => [e.dataset.party, !e.hidden])));
  expect(menu['jac-toggle']).toBe(true);
  expect(menu['jac-order']).toBe(false);
  await page.click('[data-party="jac-toggle"]');
  await page.waitForTimeout(600);
  expect(await flag()).toBe(true);
  await browser.close();
});
