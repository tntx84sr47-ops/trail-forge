/* B1 C2 — wild mobs and nests in the real client (956x440; SwiftShader proves correctness, not GPU time).
   1) The forest spawn zone sends its animals (wolves / boar / raven) around the player by day.
   2) At night a Murk nest burns when the player stands at it with the lantern (nest:burn), and turns to ash. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const at = (page: Page, x: number, z: number, tod: number) =>
  page.evaluate(
    ([x, z, tod]) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 0.1;
      tf.state.familyMode = true;
      tf.state.timeOfDay = tod;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
    },
    [x, z, tod],
  );

test('B1 C2: forest zone animals appear by day; a nest burns at night', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  // Forest fauna zone centre (-260, -310), by day.
  await at(page, -260, -310, 0.45);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.mobs ?? []).some((m: any) => m.zone === 'forest_fauna'), null, { timeout: 60_000 });
  const ids = await page.evaluate(() => (window as any).__tf.state.combat.mobs.filter((m: any) => m.zone).map((m: any) => m.id));
  console.log('B1 C2 zone mobs', ids);
  for (const id of ids) expect(['touched_wolf', 'touched_boar', 'touched_raven']).toContain(id);
  // Face the nearest one and take a shot.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const m = tf.state.combat.mobs.filter((x: any) => x.zone).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    for (const q of tf.state.combat.mobs) if (q !== m) q.mode = 'idle';
    m.mode = 'idle';
    p.x = m.x - Math.sin(0.6) * 7;
    p.z = m.z - Math.cos(0.6) * 7;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.2 });
  });
  await page.waitForTimeout(1200);
  await at(page, ...(await page.evaluate(() => { const p = (window as any).__tf.state.player.position; return [p.x, p.z]; })) as [number, number], 0.45);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/b1-forest-zone-956x440.png' });
  // First v1 nest: 40 m from the zone centre at angle 0.4.
  const nest = { x: Math.round(-260 + Math.sin(0.4) * 40), z: Math.round(-310 + Math.cos(0.4) * 40) };
  // Stand 1.8 m east of it, facing it: the camera sees the nest glow while it burns.
  await at(page, nest.x + 1.8, nest.z, 0.9);
  await page.evaluate(() => (window as any).__tf.command({ type: 'look', yaw: -Math.PI / 2, pitch: -0.45 }));
  await page.waitForFunction((id) => ((window as any).__tf.state.combat?.nests?.[id]?.b ?? 0) >= 1.6, 'nest_forest_1', { timeout: 30_000 });
  await page.screenshot({ path: 'docs/shots/b1-nest-burning-956x440.png' });
  await page.waitForFunction((id) => ((window as any).__tf.state.combat?.nests?.[id]?.b ?? 0) >= 3, 'nest_forest_1', { timeout: 30_000 });
  await browser.close();
});
