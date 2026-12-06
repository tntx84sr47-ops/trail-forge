/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H2b in the real game: riding your horse trains it (distance ridden → speed and stamina skills), the stamina
 * pool follows breed and skill, and the stable panel shows the three skills. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-wq3-h2b-horse-train-956x440.png.
 */
test('riding trains the horse; the stable panel shows its skills', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    tf.state.timeOfDay = 0.45;
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    const h = tf.state.horses.find((x: any) => x.tamed);
    tf.state.horseLife.ids[h.id].born = -60; // adult
    const max0 = h.maxStamina;
    // ride 1.5 km in a straight line through the game tick (the horse carries the player)
    h.mounted = true;
    tf.state.player.mounted = true;
    for (let k = 0; k < 170; k++) {
      h.x += 0.9; tf.state.player.position.x = h.x; tf.state.player.position.z = h.z;
      tf.tick(0.1);
    }
    const tr = tf.state.horseLife.train?.[h.id];
    h.mounted = false;
    tf.state.player.mounted = false;
    return { id: h.id, max0, max1: h.maxStamina, tr };
  });
  console.log('H2b', JSON.stringify(r));
  expect(r.tr, 'training record').toBeTruthy();
  expect(r.tr.km).toBeGreaterThan(0.1);
  expect(r.tr.speed).toBeGreaterThan(0);
  expect(r.tr.stamina).toBeGreaterThan(r.tr.speed);
  // the stable panel lists the skills of a stabled horse
  await page.evaluate(async (id: string) => {
    const tf = (window as any).__tf;
    tf.state.horseLife.train[id] = { speed: 0.42, stamina: 0.57, calm: 0.18, km: 12 };
    const s = tf.state.horseLife.stables.find((q: any) => q.villageId === 'meadow');
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    const h = tf.state.horses.find((x: any) => x.id === id);
    h.x = gate.x + 2; h.z = gate.z + 1;
    tf.state.coins = Math.max(tf.state.coins, 20);
    tf.command({ type: 'stable', op: 'in', horseId: id });
  }, r.id);
  await page.locator('#tf-stable-chip').tap();
  const row = page.locator(`#tf-stable [data-horse="${r.id}"] [data-skills]`);
  await expect(row).toContainText(/speed 42%|скорость 42%/);
  await expect(row).toContainText(/stamina 57%|выносливость 57%/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-wq3-h2b-horse-train-956x440.png' });
  await browser.close();
});
