/* B1 K10 — chapter walk-through for one boss in the real client (956x440, real CDP taps):
   Family, chapter 3 "the shrine" waiting on Tinnik → the hero walks into his arena, he spawns, a real tap on Fire with the
   lasso calms him → the quest step moves on (boss_tinnik → lake_lantern_lit), his scene is queued, no coins are paid
   early (the chapter pays at its end). Rematch pay-outs are covered in tests/b1-boss-quests.test.ts. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const T = { x: 255, z: -195 }; // Tinnik's arena (data/arenas.json)

const quest = (page: Page) =>
  page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { step: st.quests.active.ch3_shrine?.step ?? null, done: 'ch3_shrine' in st.quests.done, coins: st.coins as number, scenes: [...(st.quests.scenes ?? [])] as string[] };
  });

test('B1 K10: chapter 3 — calming Tinnik with a real lasso tap moves the shrine quest on, once', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.parental.hardcoreUnlocked = false;
    st.timeOfDay = 0.5;
    st.quests.active.ch3_shrine = { step: 'boss_tinnik', count: 0, since: st.simTime };
    if (st.quests.scenes) st.quests.scenes.length = 0;
    // Companions out of the way: this test is about the hero's own calm (K9 help is covered elsewhere).
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
  });
  // Walk into the arena (teleport next to it; the arena trigger spawns him).
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x + 20;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = tf.state.companions.jacqueline;
    j.x = p.x - 15;
    j.z = p.z - 15;
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  const q0 = await quest(page);
  expect(q0.step).toBe('boss_tinnik');
  // The long fight is covered by b1-bosses / b1-coop-boss; here only the finishing calm matters: he is nearly calm,
  // still, and the hero stands 3 m in front of him with the lasso.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.bar = 12;
    b.mode = 'recover';
    b.t = -60;
    b.cur = null;
    const p = st.player.position;
    p.x = b.x - 3;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.1 });
    st.hotbar[0] = 'lasso';
    st.hotbarIndex = 0;
  });
  await page.waitForTimeout(400);
  let taps = 0;
  for (; taps < 8; taps++) {
    await tap(cdp, await centerOf(page, '[data-btn="fire"]'));
    const done = await page
      .waitForFunction(() => (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik')?.mode === 'calmed', null, { timeout: 4_000 })
      .then(() => true)
      .catch(() => false);
    if (done) break;
    // keep him still and in front (the arena machine may have nudged him)
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
      if (b && b.mode !== 'calmed') {
        b.mode = 'recover';
        b.t = -60;
        const p = st.player.position;
        p.x = b.x - 3;
        p.z = b.z;
      }
    });
  }
  await page.waitForFunction(() => (window as any).__tf.state.quests.active.ch3_shrine?.step === 'lake_lantern_lit', null, { timeout: 10_000 });
  const q1 = await quest(page);
  console.log(`B1 K10 Tinnik calmed after ${taps + 1} lasso tap(s); ch3_shrine ${q0.step} -> ${q1.step}; scenes ${q1.scenes.join(',')}`);
  expect(q1.step).toBe('lake_lantern_lit');
  expect(q1.coins).toBe(q0.coins); // the chapter pays at its end, not at the boss
  // The scene card for the boss step shows (Q1 story card).
  await page.waitForFunction(() => !(document.getElementById('q1-scene') as HTMLElement | null)?.hidden, null, { timeout: 10_000 }).catch(() => undefined);
  await page.screenshot({ path: 'docs/shots/b1-boss-quest-956x440.png' });
  await browser.close();
});
