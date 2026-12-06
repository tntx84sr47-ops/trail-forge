/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD (owner screenshot via LEAD, 2026-12-06): the chapter-1 bridge over the quiet stream near camp is a real bridge
 * (planks, rails, piles) and, in v2, the river's water runs under it (the drawn ground no longer covers the channel).
 * The hero stands on the deck. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-bridge-v2-956x440.png, world-bridge-v1-956x440.png, world-bridge-deck-v2-956x440.png.
 */
for (const v of [2, 1]) {
  test(`v${v}: the chapter-1 bridge spans the stream; the hero stands on its deck`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, `?world=${v}`);
    const r = await page.evaluate(async () => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      const css = document.createElement('style');
      css.textContent = 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }';
      document.head.appendChild(css);
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      tf.state.timeOfDay = 0.45;
      tf.state.weather = 'clear';
      tf.state.dialog = null;
      const st = tf.state.story;
      st.card = null;
      st.bridgeBuilt = true;
      const s = st.sites.stream;
      for (let k = 0; k < 10; k++) await new Promise((res) => setTimeout(res, 100)); // the bridge is built on the next frame
      const b = (window as any).__tfStoryBridge;
      const c = Number.isFinite(b.x) ? b : s;
      const p = tf.state.player.position;
      // off to the side on the bank, looking at the crossing from downstream (across the deck's axis)
      const ac = Number.isFinite(b.x) ? { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) } : { x: s.dx, z: s.dz };
      p.x = c.x - ac.x * 11 + ac.z * 3; p.z = c.z - ac.z * 11 - ac.x * 3; p.y = tf.heightAt(p.x, p.z) + 1;
      for (const h of tf.state.horses) { h.follow = 'stay'; h.x = p.x + 200; h.z = p.z + 200; }
      for (let k = 0; k < 30; k++) {
        const jac = tf.state.companions?.jacqueline;
        if (jac && typeof jac.x === 'number') { jac.x = p.x - ac.x * 6; jac.z = p.z - ac.z * 6; }
        const yaw = Math.atan2(c.x - p.x, c.z - p.z) + 0.3;
        tf.command({ type: 'look', yaw, pitch: -0.25 });
        tf.state.player.yaw = yaw;
        await new Promise((res) => setTimeout(res, 100));
      }
      return { s };
    });
    await page.screenshot({ path: `docs/shots/world-bridge-v${v}-956x440.png` });
    // walk onto the middle of the deck: the hero stands on it, not in the channel
    const deck = await page.evaluate(async () => {
      const tf = (window as any).__tf;
      const b = (window as any).__tfStoryBridge;
      const p = tf.state.player.position;
      const along = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
      p.x = b.x + along.x * 3.2; p.z = b.z + along.z * 3.2; p.y = tf.heightAt(p.x, p.z) + 3;
      for (let k = 0; k < 40; k++) { tf.command({ type: 'move', x: 0, z: 0 }); tf.tick(0.05); }
      // the hero walks across the deck towards the far bank
      const ys: number[] = [];
      for (let k = 0; k < 60; k++) {
        p.x -= along.x * 0.11; p.z -= along.z * 0.11;
        tf.tick(0.05);
        ys.push(+(p.y - tf.heightAt(p.x, p.z)).toFixed(2));
      }
      const yaw = Math.atan2(-along.x, -along.z) + 0.9;
      for (let k = 0; k < 20; k++) {
        tf.command({ type: 'look', yaw, pitch: -0.2 });
        tf.state.player.yaw = yaw;
        await new Promise((res) => setTimeout(res, 100));
      }
      return { ys, b, inWater: tf.state.player.inWater, swimming: !!tf.state.player.swimming };
    });
    console.log(`v${v} hero height above the ground while crossing`, JSON.stringify(deck));
    expect(deck.swimming, 'not swimming under the bridge').toBe(false);
    if (v === 2) {
      // over the channel the deck holds the hero up above the riverbed
      expect(Math.max(...deck.ys), 'standing on the deck above the riverbed').toBeGreaterThan(0.6);
      await page.screenshot({ path: 'docs/shots/world-bridge-deck-v2-956x440.png' });
    }
    expect(r.s).toBeTruthy();
    await browser.close();
  });
}
