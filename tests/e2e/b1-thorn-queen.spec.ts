/* B1 C0 — Thorn Queen glow-mushrooms in the real client (956x440, SwiftShader; proves browser correctness, not GPU time).
   The host walks into the root-cave arena (teleport), the queen spawns from the arena trigger, standing on a mushroom
   lights it; the station meshes are drawn and the fight adds only a few draw calls. */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('B1 C0: Thorn Queen spawns in her arena, a mushroom lights under the player, few extra draw calls', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  // Real tap on the world (closes any hint bubble, no game effect).
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.35 });
  const ARENA = { x: -380, z: -400 };
  const go = (x: number, z: number) =>
    page.evaluate(([x, z]) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 0.1;
      tf.state.familyMode = true;
      tf.state.timeOfDay = 0.5;
      // A calm shot: no prologue dialog over the arena.
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
    }, [x, z]);
  // Stand just outside the trigger first: measure the scene without the boss.
  await go(ARENA.x + 60, ARENA.z);
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => (window as any).__tf.sceneInfo().drawCalls as number);
  await go(ARENA.x + 20, ARENA.z);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_thorn_queen'), null, { timeout: 30_000 });
  // Step onto the east mushroom (6 m from the centre) and hold still.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_thorn_queen');
    b.mode = 'phase'; // keep the queen busy changing phase so the shot is calm and deterministic
    b.t = -30;
  });
  await go(ARENA.x + 6, ARENA.z);
  await page.waitForFunction(() => {
    const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_thorn_queen');
    return Array.isArray(b?.m?.mush) && b.m.mush.some((v: number) => v >= 1.5);
  }, null, { timeout: 30_000 });
  // Look at the queen from the lit mushroom.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = -380 + 12;
    p.z = -400 + 3;
    tf.command({ type: 'look', yaw: Math.atan2(-12, -3), pitch: -0.25 });
  });
  await page.waitForTimeout(1200);
  const during = await page.evaluate(() => (window as any).__tf.sceneInfo().drawCalls as number);
  await page.screenshot({ path: 'docs/shots/b1-thorn-queen-956x440.png' });
  const lit = await page.evaluate(() => (window as any).__tf.state.combat.bosses[0].m.mush.filter((v: number) => v >= 1.5).length);
  console.log('B1 C0 draw calls before/during', before, during, 'lit', lit);
  expect(lit).toBeGreaterThanOrEqual(1);
  expect(during - before).toBeLessThanOrEqual(20);
  await browser.close();
});
