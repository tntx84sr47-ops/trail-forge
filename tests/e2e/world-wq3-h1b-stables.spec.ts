/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H1b in the real game: a stable stands outside Meadow (a fenced paddock with a lean-to, trough and hay).
 * At its gate the action button leads your horse in: it stands in a stall, the fee goes to the village, and a toast
 * says so. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h1b-stable-956x440.png.
 */
test('your horse goes into the Meadow stable at the gate', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const s = tf.state.horseLife?.stables?.find((q: any) => q.villageId === 'meadow');
    if (!s) return null;
    const p = tf.state.player.position;
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    const h = tf.state.horses.find((x: any) => x.tamed);
    h.mounted = false;
    h.x = gate.x + 2; h.z = gate.z + 1;
    tf.state.coins = Math.max(tf.state.coins, 20);
    tf.command({ type: 'action' });
    return { s, horse: h.id, stable: tf.state.horseLife.ids[h.id].stable, hx: h.x, hz: h.z, coins: tf.state.coins };
  });
  console.log('H1b', JSON.stringify(r));
  expect(r, 'a Meadow stable exists').toBeTruthy();
  expect(r!.stable).toBe(r!.s.id);
  expect(Math.hypot(r!.hx - r!.s.x, r!.hz - r!.s.z), 'the horse stands inside the paddock').toBeLessThan(5);
  await page.evaluate(async (s: any) => {
    const st = document.createElement('style');
    st.textContent = '#hud, #panel, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(st);
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    // stand out in front of the gate, a little to the side, and look in
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const side = { x: f.z, z: -f.x };
    p.x = s.x + f.x * 5.5 + side.x * 4.5; p.z = s.z + f.z * 5.5 + side.z * 4.5; p.y = tf.heightAt(p.x, p.z) + 1;
    for (let k = 0; k < 25; k++) {
      const jac = tf.state.companions?.jacqueline;
      if (jac && typeof jac.x === 'number') { jac.x = p.x + f.x * 6 - side.x * 6; jac.z = p.z + f.z * 6 - side.z * 6; }
      const yaw = Math.atan2(s.x - f.x * 1.5 - p.x, s.z - f.z * 1.5 - p.z) + 0.75; // the hero to the left of the paddock, not in front of it
      tf.command({ type: 'look', yaw, pitch: -0.42 });
      tf.state.player.yaw = yaw;
      tf.state.timeOfDay = 0.45;
      await new Promise((res) => setTimeout(res, 100));
    }
  }, r!.s);
  const built = await page.evaluate(() => (window as any).__tfStables?.stables ?? 0);
  expect(built, 'both stables are drawn').toBe(2);
  await page.screenshot({ path: 'docs/shots/world-wq3-h1b-stable-956x440.png' });
  await browser.close();
});
