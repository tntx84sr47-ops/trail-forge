/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-C1 in the real game: the hero chops a tree with the axe (action held). At 0 hp the tree falls away from the
 * hero (hinge at the stump), lands as a log with its crown, and stays; 'action' next to it picks it up for wood.
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-wc1-{falling,lying}-956x440.png.
 */
test('a chopped tree falls away from the hero, lies as a log, and is picked up for wood', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '');
  await page.waitForTimeout(2500);
  const T = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const p = tf.state.player.position;
    // the nearest lone standing tree on fairly flat, dry ground
    const st = tf.state;
    const tree = st.resources
      .filter((r: any) => r.kind === 'tree' && r.hp > 0)
      .filter((r: any) => !st.resources.some((o: any) => o !== r && o.hp > 0 && Math.hypot(o.x - r.x, o.z - r.z) < 6))
      .filter((r: any) => Math.abs(tf.heightAt(r.x + 5, r.z) - tf.heightAt(r.x, r.z)) < 0.8 && tf.heightAt(r.x, r.z) > (tf.waterLevel ?? -1e9) + 0.5)
      .sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    p.x = tree.x - 1.1;
    p.z = tree.z;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.hotbar[0] = 'axe';
    tf.state.hotbarIndex = 0;
    tf.command({ type: 'look', yaw: Math.PI / 2 - 0.9, pitch: -0.2 });
    return { id: tree.id, x: tree.x, z: tree.z, hp: tree.hp };
  });
  console.log('W-C1 tree', JSON.stringify(T));
  const hide = async () =>
    page.evaluate(() => {
      const s = document.createElement('style');
      s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
      document.head.appendChild(s);
    });
  // hold action until the tree is down (game time, SwiftShader may be slow)
  let felled = false;
  for (let i = 0; i < 600 && !felled; i++) {
    felled = await page.evaluate((id: string) => {
      const tf = (window as any).__tf;
      const r = tf.state.resources.find((q: any) => q.id === id);
      if (r.hp > 0) tf.command({ type: 'action' });
      return r.hp <= 0;
    }, T.id);
    if (!felled) await page.waitForTimeout(100);
  }
  expect(felled, 'the tree is chopped down').toBe(true);
  await hide();
  // watch from the side: 8 m south of the fall line, looking north (+z) — the hero no longer pushes the log
  await page.evaluate(({ x, z }: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x + 2.6;
    p.z = z - 8;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.15 });
  }, T);
  // mid-fall shot
  for (let i = 0; i < 100; i++) {
    const tilt = await page.evaluate(() => (window as any).__tf.state.logs?.[0]?.tilt ?? 0);
    if (tilt > 0.5) break;
    await page.waitForTimeout(30);
  }
  const mid = await page.evaluate(() => {
    const l = (window as any).__tf.state.logs[0];
    return { tilt: +l.tilt.toFixed(2), phase: l.phase };
  });
  await page.screenshot({ path: 'docs/shots/world-wc1-falling-956x440.png' });
  // lying
  let lying: any = null;
  for (let i = 0; i < 200 && !lying; i++) {
    lying = await page.evaluate(() => {
      const l = (window as any).__tf.state.logs?.[0];
      return l && l.phase !== 'fall' ? { x: l.x, z: l.z, y: l.y, phase: l.phase, qty: l.qty, len: l.len } : null;
    });
    if (!lying) await page.waitForTimeout(100);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-wc1-lying-956x440.png' });
  console.log('W-C1', JSON.stringify({ mid, lying }));
  expect(lying, 'the tree lands as a log').toBeTruthy();
  expect(lying.x - T.x, 'fell away from the hero (east)').toBeGreaterThan(1.5);
  // pick it up
  const got = await page.evaluate(({ x, z }: any) => {
    const tf = (window as any).__tf;
    const w0 = tf.state.inventory.filter((r: any) => r.id === 'wood').reduce((a: number, r: any) => a + r.qty, 0);
    const p = tf.state.player.position;
    p.x = x;
    p.z = z - 1.2;
    tf.command({ type: 'action' });
    const w1 = tf.state.inventory.filter((r: any) => r.id === 'wood').reduce((a: number, r: any) => a + r.qty, 0);
    return { wood: w1 - w0, logs: tf.state.logs?.length ?? 0 };
  }, lying);
  console.log('W-C1 pick', JSON.stringify(got));
  expect(got.logs).toBe(0);
  expect(got.wood).toBe(lying.qty);
  await browser.close();
});
