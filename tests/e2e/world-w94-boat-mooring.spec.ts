/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W94 BOAT-MOORING (S-722b7c9) in the real client (family world v1): a player's rowing boat left empty beside the
 * Lakeside pier is tied to a deck-edge post with one rope; with somebody at the oars, or rowed away, the rope is gone.
 * HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w94-boat-mooring-956x440.png.
 */
test('a rowing boat left at the pier is tied to it with a rope', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.45; }, 100);
    document.body.classList.add('tf-cutscene');
    const st = document.createElement('style'); st.textContent = '#hud,#ui-root,.toast,[class*="story"]{visibility:hidden!important}'; document.head.append(st);
  });
  await page.waitForFunction(() => !!(window as any).__tf.state.boats?.find((b: any) => b.id === 'ferry-lakeside')?.piers, null, { timeout: 30_000 });
  const d = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    const A = f.piers[0];
    const ax = A.moor.x - A.shore.x, az = A.moor.z - A.shore.z, al = Math.hypot(ax, az), ux = ax / al, uz = az / al;
    // beside the deck, 75 % of the way out, 1.9 m off its centre line, lying along the pier
    const k = 0.75 * al, side = 1.9;
    const bx = A.shore.x + ux * k + uz * side, bz = A.shore.z + uz * k - ux * side;
    const boat = { id: 'e2e-w94-boat', owner: st.player.id ?? 'p1', x: bx, z: bz, yaw: Math.atan2(ux, uz), y: tf.game.waterLevel, rower: null, passenger: null };
    st.boats.push(boat);
    const p = st.player.position; p.x = A.shore.x - ux * 6; p.z = A.shore.z - uz * 6; p.y = tf.game.heightAt(p.x, p.z) + 1;
    return { A, bx, bz, ux, uz };
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfBoats?.moored), { timeout: 20_000 }).toBe(1);
  await page.evaluate(({ bx, bz, ux, uz }) => {
    const tf = (window as any).__tf;
    const y = tf.game.waterLevel;
    // from the open-water side of the boat, up, looking at the boat and the deck edge
    tf.camAt([bx + uz * 4.2 - ux * 3, y + 3.4, bz - ux * 4.2 - uz * 3], [bx - uz * 0.9, y + 0.3, bz + ux * 0.9]);
  }, d);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/world-w94-boat-mooring-956x440.png' });
  // somebody takes the oars: cast off
  const rowing = await page.evaluate(async () => {
    const b = (window as any).__tf.state.boats.find((q: any) => q.id === 'e2e-w94-boat');
    b.rower = 'someone';
    await new Promise((r) => setTimeout(r, 600));
    const n = (window as any).__tfBoats.moored;
    b.rower = null;
    return n;
  });
  // rowed away into the lake: nothing to tie to
  const away = await page.evaluate(async ({ ux, uz }) => {
    const b = (window as any).__tf.state.boats.find((q: any) => q.id === 'e2e-w94-boat');
    b.x += uz * 12 + ux * 8; b.z += -ux * 12 + uz * 8;
    await new Promise((r) => setTimeout(r, 600));
    return (window as any).__tfBoats.moored;
  }, d);
  console.log('W94', JSON.stringify({ rowing, away, A: d.A.id }));
  expect(rowing).toBe(0);
  expect(away).toBe(0);
  await browser.close();
});
