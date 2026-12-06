/* OD-2b stage 4 (COMBAT) — boss signature motion in the real client (956x440). For a few bosses: a rematch spawn at its
   arena, the hero 14 m away side-on, one frame while the boss walks over and one late in its wind-up.
   Frames: test-results/od2b-styles/<TF_TAG>-<boss>-walk|tele.png (TF_TAG=before|after); the committed sheet is
   docs/shots/od2b-boss-styles-before-after.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import { mkdirSync } from 'node:fs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';
const DIR = 'test-results/od2b-styles';
const BOSSES: [string, number, number][] = [
  ['boss_hermit_crab', 735, 470],
  ['boss_python_king', 530, 465],
  ['boss_breakwood', -440, -120],
  ['boss_thorn_queen', -380, -400],
];

const place = (page: Page, id: string, dist: number) =>
  page.evaluate(
    ([id, dist]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const b = st.combat.bosses.find((x: any) => x.id === id);
      const p = st.player.position;
      const d = Math.PI / 2 + 0.6; // hero off the camera axis: the boss walks at the hero, the camera sees it side-on
      p.x = b.x - Math.sin(d) * (dist as number);
      p.z = b.z - Math.cos(d) * (dist as number);
      p.y = tf.heightAt(p.x, p.z) + 0.1;
      tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
      st.vitals.stamina = 100;
    },
    [id, dist] as const,
  );

test('OD-2b stage 4: bosses move in their own way', async () => {
  test.setTimeout(420_000);
  mkdirSync(DIR, { recursive: true });
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
  });
  const seen: string[] = [];
  for (const [id, x, z] of BOSSES) {
    await page.evaluate(
      ([id, x, z]) => {
        const tf = (window as any).__tf;
        const st = tf.state;
        st.combat.mobs.length = 0;
        st.combat.bosses.length = 0;
        (st.combat.arenas ??= {})[id as string] = { wins: 1, doneAt: -1e9 };
        const p = st.player.position;
        p.x = (x as number) - 12;
        p.z = z as number;
        p.y = tf.heightAt(p.x, p.z) + 0.1;
      },
      [id, x, z] as const,
    );
    const ok = await page
      .waitForFunction((id) => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === id), id, { timeout: 25_000 })
      .then(() => true, () => false);
    if (!ok) {
      console.log(`OD-2b styles ${TAG}: ${id} did not spawn, skipped`);
      continue;
    }
    await place(page, id, 15);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${DIR}/${TAG}-${id}-walk.png` });
    await place(page, id, 8);
    const h = await page
      .waitForFunction((id) => {
        const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === id);
        return b && b.mode === 'telegraph' && b.t > 1.3 ? b.cur : null;
      }, id, { timeout: 40_000, polling: 30 })
      .catch(() => null);
    if (h) {
      await page.screenshot({ path: `${DIR}/${TAG}-${id}-tele.png` });
      console.log(`OD-2b styles ${TAG}: ${id} wind-up ${await h.jsonValue()}`);
    }
    seen.push(id);
  }
  console.log(`OD-2b styles ${TAG}: shot ${seen.join(',')}`);
  expect(seen.length).toBeGreaterThanOrEqual(2);
  await browser.close();
});

test('OD-2b stage 5: big mobs move in their own way (beetle sideways, boar stiff, gator weaving)', async () => {
  test.setTimeout(180_000);
  mkdirSync(DIR, { recursive: true });
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    const p = st.player.position;
    p.x = 255 - 48; // open sand west of Tinnik's arena
    p.z = -195;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  });
  await page.waitForTimeout(1500);
  // three mobs 6–8 m ahead and 9 m to the side approach the hero: they walk across the view, side-on to the camera
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    st.combat.mobs.length = 0;
    st.combat.bosses.length = 0;
    const ids = ['ore_beetle', 'touched_boar', 'touched_gator'];
    ids.forEach((id, i) => {
      const x = p.x + 5 + i * 3.5, z = p.z - 8 - i * 2;
      st.combat.mobs.push({ uid: `od2b5_${id}`, id, x, y: tf.heightAt(x, z), z, yaw: 0, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x, z }, target: st.activeId, k: { pk: 'od2b5', pn: 3 } });
    });
  });
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${DIR}/${TAG}-mobs-${i + 1}.png` });
  }
  const modes = await page.evaluate(() => (window as any).__tf.state.combat.mobs.map((m: any) => `${m.id}:${m.mode}`).join(','));
  console.log(`OD-2b styles ${TAG}: mobs ${modes}`);
  expect(modes).toContain('ore_beetle');
  await browser.close();
});
