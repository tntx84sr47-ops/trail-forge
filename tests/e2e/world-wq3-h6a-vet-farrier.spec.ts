/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H6a in the real game: your horse in a stable shows health and hoof bars; hurt and worn, its row offers
 * "Vet · 6" and "Farrier · 4"; tapping them heals it, shoes it and pays the village, and the buttons go away.
 * (The wear itself comes from riding — tests/world-horse-care.test.ts; here it is set up in the state.)
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h6a-vet-farrier-956x440.png.
 */
test('stable panel: vet and farrier for a hurt, worn horse', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const s = tf.state.horseLife.stables.find((q: any) => q.villageId === 'meadow');
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const rr = { x: f.z, z: -f.x };
    for (const h of tf.state.horses) if (h.tamed) { h.x += 400; h.follow = 'stay'; tf.state.horseLife.ids[h.id].stable = null; }
    const h = tf.state.horses.find((q: any) => !q.tamed);
    h.tamed = true;
    Object.assign(tf.state.horseLife.ids[h.id], { owner: tf.state.activeId, herd: null, born: -60, stable: s.id });
    const across = (0 - (s.cap - 1) / 2) * (9 / s.cap);
    h.x = s.x + rr.x * across + f.x * (-6.5 / 2 + 1.7);
    h.z = s.z + rr.z * across + f.z * (-6.5 / 2 + 1.7);
    h.maxHp = 100;
    h.hp = 35;
    (tf.state.horseLife.hoof ??= {})[h.id] = 18;
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    tf.state.coins = 30;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { id: h.id };
  });
  await page.locator('#tf-stable-chip').tap();
  const row = page.locator(`#tf-stable [data-horse="${r.id}"]`);
  await expect(row.locator('[data-health]')).toBeVisible();
  await expect(row.locator('[data-st="vet"]')).toContainText('6');
  await expect(row.locator('[data-st="farrier"]')).toContainText('4');
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h6a-vet-farrier-956x440.png' });
  await row.locator('[data-st="vet"]').tap();
  await row.locator('[data-st="farrier"]').tap();
  const after = await page.evaluate((r: any) => {
    const tf = (window as any).__tf;
    const h = tf.state.horses.find((q: any) => q.id === r.id);
    return { hp: h.hp, hoof: tf.state.horseLife.hoof[r.id], coins: tf.state.coins };
  }, r);
  expect(after.hp).toBe(100);
  expect(after.hoof).toBe(100);
  expect(after.coins).toBe(20);
  await expect(row.locator('[data-st="vet"]')).toHaveCount(0);
  await expect(row.locator('[data-st="farrier"]')).toHaveCount(0);
  await browser.close();
});
