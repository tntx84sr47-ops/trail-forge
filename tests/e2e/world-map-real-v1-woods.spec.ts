/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD MAP-REAL-10: the family (v1) world's woods and glades (MAP-REAL-9) — on the round minimap, and in 3D from a
 * camera standing in a glade looking at a grove (spot chosen by the same rule the forest is placed by). Cutscenes
 * are marked seen before load so the camera is the player's. ?bgfast=1 builds the minimap tile quickly.
 * 956x440 emulated touch (software GL, not an iPhone). Shots: docs/shots/world-map-real-v1-{minimap,grove}-956x440.png.
 */
/**
 * A glade facing a grove in the default v1 world (seed 42): found once with v1WoodsCoverAt (density ≤ 0.25 here, all
 * 30–90 m samples ahead at full cover). e2e cannot import shared/terrain.ts (JSON modules), so it is a constant.
 */
const spot = { x: 58, z: 15.5, yaw: 1.9635 };
test('MAP-REAL-10: family-world woods on the minimap and a grove in 3D', async () => {
  test.setTimeout(300_000);
  console.log('MAP-REAL-10 spot', JSON.stringify(spot));
  const { browser, page } = await launch({ width: 956, height: 440 }, '?bgfast=1' + (process.env.TF_Q ?? ''));
  await page.evaluate(() => {
    localStorage.setItem('tf.cutscenes.seen', JSON.stringify(['prologue', 'crossroads_lantern', 'lake_lantern', 'soot_gives_cargo', 'moon_deer_heal', 'lantern_festival', 'pro_arrive', 'pro_mist', 'lake_lantern_framed', 'crossroads_lantern_framed', 'ch1_marta_meet', 'ch1_night', 'ch2_lantern_bottom']));
  });
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__tf?.state, null, { timeout: 60_000 });
  const place = async (s: { x: number; z: number; yaw: number }) => {
    await page.evaluate(([x, z, yaw]) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 1;
      tf.state.player.yaw = yaw;
      tf.command({ type: 'look', yaw, pitch: -0.04 });
      const adam = tf.state.companion;
      if (adam) { adam.x = x + 60; adam.z = z + 60; }
      for (let k = 0; k < 6; k++) tf.tick(0.1);
    }, [s.x, s.z, s.yaw] as const);
  };
  await place(spot);
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 120_000, polling: 250 });
  const mini = await page.evaluate(() => (window as any).__tfMiniRelief);
  console.log('MAP-REAL-10 minimap', JSON.stringify(mini));
  expect(mini.woodsPx, 'v1 minimap tile shows woods').toBeGreaterThan(600); // W125: the woods that stand (was > 3000: every pixel of the field's lone-tree floor counted)
  await place(spot); // the story may have moved the player meanwhile
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => (window as any).__tf.sceneInfo());
  console.log('MAP-REAL-10 scene', JSON.stringify({ drawCalls: info.drawCalls, triangles: info.triangles, treeBatches: info.treeBatches }));
  expect(info.treeBatches, 'the forest stays a fixed set of batches').toBeLessThanOrEqual(8); // W132: + one batch, the named woods' oak giants
  await page.screenshot({ path: 'docs/shots/world-map-real-v1-grove-956x440.png' });
  const box = (await page.locator('#minimap').boundingBox())!;
  await page.screenshot({ path: 'docs/shots/world-map-real-v1-minimap-956x440.png', clip: { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 } });
  await browser.close();
});
