/* B1 stage 2b C4 — combat feel in the real client (956x440, real CDP taps; SwiftShader proves correctness, not GPU time).
   Hardcore: a real tap on "Strike" next to Tinnik → he squashes back (hit reaction) and the camera gives one light shake.
   Family: a mob's blow on the player never shakes the camera; the struck creature only bounces. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const go = (page: Page, x: number, z: number, family: boolean) =>
  page.evaluate(
    ([x, z, family]) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 0.1;
      tf.state.familyMode = family;
      tf.state.parental.hardcoreUnlocked = !family; // K7: Hardcore = Family off + unlock
      tf.state.timeOfDay = 0.5;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
    },
    [x, z, family] as [number, number, boolean],
  );
const feel = (page: Page) => page.evaluate(() => ({ ...(window as any).__tfB1.feel }) as { shakes: number; reactions: number });
/** Tinnik's view scale right now (1 = at rest). */
const tinnikScale = (page: Page) =>
  page.evaluate(() => {
    const layers = (window as any).__tfB1.layers() as any[];
    const root = layers.find((l) => l.name === 'b1-bosses');
    const g = root?.children?.find((c: any) => c.type === 'Group' && c.visible && c.children.length > 0);
    return g ? ((g.userData.feelSy ?? g.scale.y) as number) : 1; // hit reaction only, not the OD-2b breathing
  });

test('B1 C4: Hardcore strike — Tinnik reacts and the camera shakes lightly; Family blows never shake', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await go(page, 255 + 20, -195, false);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = tf.state.player.position;
    p.x = b.x - 2.5;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.1 });
    b.mode = 'recover';
    b.t = -60;
    b.cur = null;
  });
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 10_000 });
  const f0 = await feel(page);
  // The reaction lasts ~0.26 s, a few frames on a slow test machine: record every frame in the page, not by polling.
  await page.evaluate(() => {
    const rec = { minSy: 1, tx: 0, tz: 0, frames: 0 };
    (window as any).__od2bRec = rec;
    const t0 = performance.now();
    const f = () => {
      const layers = (window as any).__tfB1.layers() as any[];
      const root = layers.find((l) => l.name === 'b1-bosses');
      const g = root?.children?.find((c: any) => c.type === 'Group' && c.visible && c.children.length > 0);
      if (g) {
        rec.frames++;
        rec.minSy = Math.min(rec.minSy, (g.userData.feelSy ?? g.scale.y) as number);
        const tx = (g.userData.feelTx ?? 0) as number;
        if (Math.abs(tx) > Math.abs(rec.tx)) {
          rec.tx = tx;
          rec.tz = (g.userData.feelTz ?? 0) as number;
        }
      }
      if (performance.now() - t0 < 3000) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await tap(cdp, await centerOf(page, '#b1Strike'));
  await page.waitForFunction(() => (window as any).__od2bRec.minSy < 0.995, null, { timeout: 3_000 });
  await page.waitForTimeout(400);
  const sq = (await page.evaluate(() => ({ ...(window as any).__od2bRec }))) as { minSy: number; tx: number; tz: number; frames: number };
  console.log('B1 C4 Tinnik squash scale', sq.minSy.toFixed(3), 'OD-2b flinch tilt', sq.tx.toFixed(3), sq.tz.toFixed(3), 'frames', sq.frames);
  // OD-2b flinch, struck from the west (the hero stands at -x): the top tips east, away from the blow. The peak may fall
  // between two frames, so only the direction is strict.
  expect(sq.tx).toBeGreaterThan(0.005);
  expect(Math.abs(sq.tz)).toBeLessThan(sq.tx);
  await page.screenshot({ path: 'docs/shots/b1-hit-reaction-956x440.png' });
  const f1 = await feel(page);
  expect(f1.shakes).toBeGreaterThan(f0.shakes);
  expect(f1.reactions).toBeGreaterThan(f0.reactions);
  await page.waitForTimeout(600);
  expect(await tinnikScale(page)).toBeCloseTo(1, 3); // settles back

  // Family: a wolf right next to the player strikes (stamina, never health) — no camera shake.
  await go(page, -260, -310, true);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.combat.bosses.length = 0;
  });
  const s0 = (await feel(page)).shakes;
  const st0 = await page.evaluate(() => (window as any).__tf.state.vitals.stamina as number);
  const hp0 = await page.evaluate(() => (window as any).__tf.state.vitals.hp as number);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const m = { uid: 'qa_wolf', id: 'touched_wolf', x: p.x + 1.2, y: p.y, z: p.z, yaw: -Math.PI / 2, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x: p.x + 1.2, z: p.z }, target: tf.state.activeId };
    tf.state.combat.mobs.push(m);
  });
  await page.waitForFunction((s) => ((window as any).__tf.state.vitals.stamina as number) < s - 0.5, st0, { timeout: 20_000 });
  expect(await page.evaluate(() => (window as any).__tf.state.vitals.hp)).toBeGreaterThanOrEqual(hp0); // never loses health (it may regenerate)
  expect((await feel(page)).shakes).toBe(s0);
  await browser.close();
});
