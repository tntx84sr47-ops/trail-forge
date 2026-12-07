/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H6b in the real game: your old horse (18 y) in a stable shows "Retire"; tapping it frees the stall and the
 * horse appears under "Pasture (retired)" with "Bring home", grazing beside the stable; "Bring home" takes it back.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h6b-retire-956x440.png.
 */
test('stable panel: retire an old horse to the pasture, bring it home', async () => {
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
    Object.assign(tf.state.horseLife.ids[h.id], { owner: tf.state.activeId, herd: null, born: -181, stable: s.id });
    const across = (0 - (s.cap - 1) / 2) * (9 / s.cap);
    h.x = s.x + rr.x * across + f.x * (-6.5 / 2 + 1.7);
    h.z = s.z + rr.z * across + f.z * (-6.5 / 2 + 1.7);
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { id: h.id };
  });
  await page.locator('#tf-stable-chip').tap();
  const sheet = page.locator('#tf-stable');
  await sheet.locator(`[data-horse="${r.id}"] [data-st="retire"]`).tap();
  const pasture = sheet.locator(`[data-pasture="${r.id}"]`);
  await expect(pasture).toBeVisible();
  await expect(sheet.locator(`[data-horse="${r.id}"]`)).toHaveCount(0); // the stall is free
  const st = await page.evaluate((r: any) => {
    const tf = (window as any).__tf;
    return { retired: !!tf.state.horseLife.retired?.[r.id], stable: tf.state.horseLife.ids[r.id].stable };
  }, r);
  expect(st).toEqual({ retired: true, stable: null });
  await pasture.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h6b-retire-956x440.png' });
  await pasture.locator('[data-st="home"]').tap();
  await expect(pasture).toHaveCount(0);
  expect(await page.evaluate((r: any) => !!(window as any).__tf.state.horseLife.retired?.[r.id], r)).toBe(false);
  await browser.close();
});
