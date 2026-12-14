/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W85 in the real client: while the village ferry waits at its berth (W82, ropes W84) a gangplank runs from the
 * deck end onto the ferry; once it leaves the plank is gone. HUD hidden, free camera close over the deck end. SwiftShader, 956x440
 * (not an iPhone). Shots: docs/shots/world-w85-ferry-gangplank-v1-956x440.png, docs/shots/world-w85-ferry-gangplank-v2-956x440.png.
 */
for (const v of ['1', '2']) {
  test(`v${v}: a gangplank runs from the deck end onto the waiting ferry`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, `?world=${v}&jac=0`);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.45; }, 100);
      document.body.classList.add('tf-cutscene');
      const st = document.createElement('style'); st.textContent = '#hud,#ui-root,.toast,[class*="story"]{visibility:hidden!important}'; document.head.append(st);
    });
    await page.waitForFunction(() => !!(window as any).__tf.state.boats?.find((b: any) => b.id === 'ferry-lakeside')?.piers, null, { timeout: 30_000 });
    // hold the clock inside the Lakeside wait (the timetable starts waiting there at t = 0 of each cycle)
    const d = await page.evaluate(() => {
      const tf = (window as any).__tf;
      const f = tf.state.boats.find((b: any) => b.id === 'ferry-lakeside');
      const [A, B] = f.piers;
      const cross = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z) / 3.5;
      const cycle = 2 * (25 + cross);
      (window as any).__hold = setInterval(() => { tf.state.simTime = Math.ceil(tf.state.simTime / cycle) * cycle + 2; }, 200);
      return { A, cycle };
    });
    await page.waitForTimeout(1500);
    const at = await page.evaluate(() => { const f = (window as any).__tf.state.boats.find((b: any) => b.id === 'ferry-lakeside'); return { x: f.x, z: f.z, y: f.y, yaw: f.yaw }; });
    console.log('W85', v, JSON.stringify({ at, pier: d.A }));
    const A = d.A;
    expect(Math.hypot(at.x - A.berth.x, at.z - A.berth.z)).toBeLessThan(0.5);
    await expect.poll(() => page.evaluate(() => (window as any).__tfBoats.ropes)).toBe(2);
    await expect.poll(() => page.evaluate(() => (window as any).__tfBoats.planks)).toBe(1);
    await page.evaluate(({ A, at }) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position; p.x = A.shore.x; p.z = A.shore.z; p.y = tf.game.heightAt(p.x, p.z) + 1;
      const ax = Math.sin(A.yaw), az = Math.cos(A.yaw); // A.yaw points from the lake centre to the shore
      // from the shore side, up and off to the side the ferry is NOT on, looking at the deck end and the hull
      const sx = at.x - A.moor.x, sz = at.z - A.moor.z;
      const sl = Math.hypot(sx, sz) || 1, px = sz / sl, pz = -sx / sl; // across the pier
      tf.camAt([A.moor.x + px * 4.5 + ax * 1.5, at.y + 3.2, A.moor.z + pz * 4.5 + az * 1.5], [(A.moor.x + at.x) / 2, at.y + 0.3, (A.moor.z + at.z) / 2]);
    }, { A, at });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `docs/shots/world-w85-ferry-gangplank-v${v}-956x440.png` });
    // let the ferry leave: the ropes are cast off
    const away = await page.evaluate(async (cycle) => {
      const tf = (window as any).__tf;
      clearInterval((window as any).__hold);
      tf.state.simTime = Math.ceil(tf.state.simTime / cycle) * cycle + 25 + 10;
      await new Promise((r) => setTimeout(r, 600));
      return (window as any).__tfBoats.ropes + (window as any).__tfBoats.planks;
    }, d.cycle);
    expect(away).toBe(0);
    await browser.close();
  });
}
