/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H6c in the real game: with 4 horseshoes in the bag, the stable panel row of your horse shows
 * "🧲 Shoe · 4 shoes"; the tap uses them up and the row shows "shod · 60 km" with the hooves bar full.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h6c-shoe-956x440.png.
 */
test('stable panel: shoe your horse with 4 horseshoes', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const s = tf.state.horseLife.stables.find((q: any) => q.villageId === 'meadow');
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const p = tf.state.player.position;
    p.x = s.x + f.x * (6.5 / 2 + 1.2);
    p.z = s.z + f.z * (6.5 / 2 + 1.2);
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) { h.mounted = false; if (h.tamed) { h.x += 400; h.follow = 'stay'; tf.state.horseLife.ids[h.id].stable = null; } }
    const h = tf.state.horses.find((q: any) => !q.tamed);
    h.tamed = true;
    Object.assign(tf.state.horseLife.ids[h.id], { owner: tf.state.activeId, herd: null, born: -60, stable: s.id });
    const rr = { x: f.z, z: -f.x };
    const across = (0 - (s.cap - 1) / 2) * (9 / s.cap);
    h.x = s.x + rr.x * across + f.x * (-6.5 / 2 + 1.7);
    h.z = s.z + rr.z * across + f.z * (-6.5 / 2 + 1.7);
    h.follow = 'stay';
    (tf.state.horseLife.hoof ??= {})[h.id] = 30;
    tf.state.inventory.push({ id: 'horseshoe', qty: 4 });
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    return { id: h.id };
  });
  await page.locator('#tf-stable-chip').tap();
  const shoe = page.locator(`#tf-stable [data-st="shoe"][data-id="${r.id}"]`);
  await expect(shoe).toContainText(/4/);
  await shoe.tap();
  await expect(page.locator(`#tf-stable [data-shod="${r.id}"]`)).toContainText(/60/);
  await expect(shoe).toHaveCount(0);
  const left = await page.evaluate(() => (window as any).__tf.state.inventory.filter((i: any) => i.id === 'horseshoe').reduce((a: number, i: any) => a + i.qty, 0));
  expect(left).toBe(0);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-wq3-h6c-shoe-956x440.png' });
  await browser.close();
});
