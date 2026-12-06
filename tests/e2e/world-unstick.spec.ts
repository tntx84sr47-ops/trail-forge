/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-A4 in the real game: three finished houses whose footprints overlap leave a pocket; the hero standing in it
 * holds W (real keyboard input). Before W-A4 the hand collision pushed the hero from one house into the next forever;
 * now the hero is nudged to the nearest free spot after ~2 s. SHOT env = before / after. 956x440 emulated touch +
 * keyboard (not an iPhone).
 */
const SHOT = process.env.SHOT ?? 'after';

test('hero in a pocket between overlapping houses gets out within ~2 s of held input', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '');
  await page.waitForTimeout(2500);
  const P = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const v = tf.state.villages.find((x: any) => x.id === 'meadow');
    const P = { x: v.center.x + v.radius + 20, z: v.center.z }; // dry meadow ground east of the village (checked: no swim)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3;
      v.buildings.push({ id: `wa4-${i}`, type: 'house', level: 1, x: P.x + Math.sin(a) * 2.4, z: P.z + Math.cos(a) * 2.4, rot: a, hp: 100, maxHp: 100, stage: 'done', progress: 1 });
    }
    v.radius += 30;
    const p = tf.state.player.position;
    p.x = P.x; p.z = P.z; p.y = tf.heightAt(P.x, P.z) + 1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.25 });
    await new Promise((r) => setTimeout(r, 1500));
    const q = tf.state.player.position;
    return { ...P, start: [+(q.x - P.x).toFixed(2), +(q.z - P.z).toFixed(2)], swim: !!tf.state.player.swimming };
  });
  console.log('W-A4 start in the pocket', JSON.stringify(P));
  expect(P.swim).toBe(false);
  await page.keyboard.down('KeyW');
  let outAt = -1;
  // game seconds from timeOfDay (+= dt·0.0035): SwiftShader may run far below 60 fps, so wall time is not game time
  const tod0 = await page.evaluate(() => (window as any).__tf.state.timeOfDay);
  const gameSec = async () => ((await page.evaluate(() => (window as any).__tf.state.timeOfDay)) - tod0) / 0.0035;
  for (let i = 0; i < 120 && outAt < 0; i++) {
    await page.waitForTimeout(150);
    const d = await page.evaluate(({ x, z }: any) => {
      const tf = (window as any).__tf;
      tf.command({ type: 'look', yaw: 0, pitch: -0.25 });
      const p = tf.state.player.position;
      // out = clear of every footprint (2.3 m + 0.35 m body, minus a hair)
      const v = tf.state.villages.find((q: any) => q.id === 'meadow');
      const free = v.buildings.filter((b: any) => String(b.id).startsWith('wa4-')).every((b: any) => Math.hypot(p.x - b.x, p.z - b.z) > 2.6);
      return free && Math.hypot(p.x - x, p.z - z) > 1 ? 1 : 0;
    }, P);
    if (d) outAt = await gameSec();
    else if ((await gameSec()) > 6) break;
  }
  await page.keyboard.up('KeyW');
  console.log('W-A4', SHOT, JSON.stringify({ outAtGameSec: +outAt.toFixed(2), heldGameSec: +(await gameSec()).toFixed(2) }));
  await page.evaluate(async ({ x, z }: any) => {
    const s = document.createElement('style');
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    tf.command({ type: 'look', yaw: Math.atan2(x - p.x, z - p.z), pitch: -0.3 });
    await new Promise((r) => setTimeout(r, 1200));
  }, P);
  await page.screenshot({ path: `docs/shots/world-wa4-unstick-${SHOT}-956x440.png` });
  if (SHOT === 'after') {
    expect(outAt, 'out of the pocket').toBeGreaterThan(0);
    expect(outAt, 'within ~2 game s of held W (+ polling slack)').toBeLessThan(3);
  } else expect(outAt, 'before W-A4 the pocket holds the hero').toBeLessThan(0);
  await browser.close();
});
