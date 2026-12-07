/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';
import { resolve } from 'node:path';

// W8 (LEAD audit): Vite serves files outside client/ at /@fs/<absolute path>; take it from this checkout, not a fixed path
const FS = (rel: string) => `/@fs${resolve(process.cwd(), rel)}`;

/**
 * T-36 — villagers keep dry feet, in the real client. The automated client starts world v1 (as old family worlds):
 * two Lakeside villagers spawn in the lake there. After ~35 s nobody stands in water deeper than a splash.
 * Shot from the shore toward the lake (SHOT = before / after), 956x440, emulated touch.
 */
const SHOT = process.env.SHOT ?? 'after';
test('Lakeside: villagers walk out of the lake and stay on land', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('lakeside');
  });
  const mods = { water: FS('shared/world/water.ts'), terrain: FS('shared/terrain.ts') };
  const depths = () =>
    page.evaluate(async (mods: { water: string; terrain: string }) => {
      const tf = (window as any).__tf;
      const W: any = await import(/* @vite-ignore */ mods.water);
      const T: any = await import(/* @vite-ignore */ mods.terrain);
      const c = T.createHeightContext(tf.state.seed, 'moontrail', tf.state.worldV);
      return tf.state.npcs.filter((n: any) => n.villageId === 'lakeside' && n.hiredT <= 0).map((n: any) => ({ id: n.id, x: n.x, z: n.z, d: +W.waterAt(c, n.x, n.z, 1.3).depth.toFixed(2) }));
    }, mods);
  const d0 = await depths();
  await page.waitForTimeout(35_000);
  const d1 = await depths();
  const spot = d0.slice().sort((a: any, b: any) => b.d - a.d)[0] ?? d0[0];
  const r = await page.evaluate((spot: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    // stand 9 m back from the deepest spawn spot, on the village side, and look at it
    const v = tf.state.villages.find((x: any) => x.id === 'lakeside');
    const dx = v.center.x - spot.x, dz = v.center.z - spot.z, L = Math.hypot(dx, dz) || 1;
    p.x = spot.x + (dx / L) * 9; p.z = spot.z + (dz / L) * 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(spot.x - p.x, spot.z - p.z), pitch: -0.2 });
    const st = document.createElement('style');
    st.textContent = '#hud, #panel { visibility: hidden !important; }';
    document.head.appendChild(st);
    return { worldV: tf.state.worldV };
  }, spot);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `docs/shots/world-villager-dry-${SHOT}-956x440.png` });
  console.log(JSON.stringify({ ...r, d0: d0.filter((x: any) => x.d > 0), d1: d1.filter((x: any) => x.d > 0) }));
  if (SHOT === 'after') for (const x of d1) expect(x.d, x.id).toBeLessThanOrEqual(0.35);
  await browser.close();
});
