/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H3a in the real game: your mare and stallion stand in the Meadow stable; the stable panel offers "Breed";
 * after the gestation a foal is born in the stable, drawn small next to its mother, and listed in the panel.
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-wq3-h3a-breed-panel-956x440.png,
 * docs/shots/world-wq3-h3a-foal-956x440.png.
 */
test('breed in the stable panel; a small foal is born beside its mother', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const s = tf.state.horseLife.stables.find((q: any) => q.villageId === 'meadow');
    const wild = tf.state.horses.filter((h: any) => !h.tamed).slice(0, 2);
    const me = tf.state.activeId;
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const rr = { x: f.z, z: -f.x };
    wild.forEach((h: any, i: number) => {
      h.tamed = true;
      const id = tf.state.horseLife.ids[h.id];
      Object.assign(id, { sex: i === 0 ? 'mare' : 'stallion', owner: me, herd: null, born: -60, stable: s.id });
      delete id.sire; delete id.dam;
      id.care = { water: 100, groom: 100, rest: 100 };
      h.hunger = h.maxHunger ?? 100;
      const across = (i - (s.cap - 1) / 2) * (9 / s.cap);
      h.x = s.x + rr.x * across + f.x * (-6.5 / 2 + 1.7);
      h.z = s.z + rr.z * across + f.z * (-6.5 / 2 + 1.7);
    });
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    return { s, mare: wild[0].id, sire: wild[1].id };
  });
  await page.locator('#tf-stable-chip').tap();
  const breed = page.locator('#tf-stable [data-st="breed"]');
  await expect(breed).toBeEnabled({ timeout: 5000 });
  await page.locator('#tf-stable [data-breed]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h3a-breed-panel-956x440.png' });
  await breed.tap();
  await expect(page.locator(`#tf-stable [data-horse="${r.mare}"] [data-preg]`)).toBeVisible({ timeout: 5000 });
  // the gestation passes (3 game days of the game tick)
  const born = await page.evaluate(async (r: any) => {
    const tf = (window as any).__tf;
    const n0 = tf.state.horses.length;
    for (let k = 0; k < 3.2 * 120 * 2 && tf.state.horses.length === n0; k++) tf.tick(0.5);
    const foal = tf.state.horses[tf.state.horses.length - 1];
    const id = tf.state.horseLife.ids[foal.id];
    return { n0, n1: tf.state.horses.length, foal: foal.id, dam: id?.dam, sire: id?.sire, stable: id?.stable };
  }, r);
  console.log('H3a', JSON.stringify(born));
  expect(born.n1).toBe(born.n0 + 1);
  expect(born.dam).toBe(r.mare);
  expect(born.sire).toBe(r.sire);
  expect(born.stable).toBe(r.s.id);
  await expect(page.locator(`#tf-stable [data-horse="${born.foal}"]`)).toBeVisible({ timeout: 5000 });
  // close the panel and look at the foal beside its mother
  await page.locator('#tf-stable [data-st="x"]').tap();
  await page.addStyleTag({ content: '#q1-scene, .story-card, #storyCard, #tf-stable-chip { visibility: hidden !important; }' });
  await page.evaluate(async (s: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const side = { x: f.z, z: -f.x };
    p.x = s.x + f.x * 2.6 + side.x * 2.2; p.z = s.z + f.z * 2.6 + side.z * 2.2; p.y = tf.heightAt(p.x, p.z) + 1;
    const own = tf.state.horses.find((h: any) => h.id === 'h1');
    if (own && !tf.state.horseLife.ids.h1?.stable) { own.x = p.x + 150; own.z = p.z + 150; own.summoned = false; } // the starter horse out of the frame
    tf.command({ type: 'setCameraMode', mode: 'first' });
    for (let k = 0; k < 25; k++) {
      const jac = tf.state.companions?.jacqueline;
      if (jac && typeof jac.x === 'number') { jac.x = p.x + 60; jac.z = p.z + 60; }
      const ow = tf.state.horses.find((h: any) => h.id === 'h1');
      if (ow && !tf.state.horseLife.ids.h1?.stable) { ow.x = p.x + 150; ow.z = p.z + 150; }
      const yaw = Math.atan2(s.x - f.x * 1.7 - p.x, s.z - f.z * 1.7 - p.z) - 0.2;
      tf.command({ type: 'look', yaw, pitch: -0.25 });
      tf.state.player.yaw = yaw;
      tf.state.timeOfDay = 0.45;
      await new Promise((res) => setTimeout(res, 100));
    }
  }, r.s);
  const shown = await page.evaluate((id: string) => (window as any).__tfHorseCoat?.shown?.[id] ?? '', born.foal);
  expect(shown.split('|').pop(), 'the foal is drawn small').toBe('0.55');
  await page.screenshot({ path: 'docs/shots/world-wq3-h3a-foal-956x440.png' });
  await browser.close();
});
