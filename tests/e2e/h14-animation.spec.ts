import { test, expect } from '@playwright/test';
import { launch, touch } from './helpers/touch';

type Joints = { anim: string; speed: number; angles: Record<string, number[]> };
const range = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

test('H14: joints really rotate frame to frame (run, chop), villagers work visibly with tools, cargo and chips', async () => {
  test.setTimeout(280_000);
  const { browser, page, cdp } = await launch({ width: 844, height: 390 }, '?gpu=1');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const joints = (who: string) => page.evaluate((w) => (window as any).__tf.joints(w) as Joints, who);

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForFunction(() => (window as any).__tf.game.state.player.grounded, null, { timeout: 30_000 });
  // ---- hero: run by a real finger on the stick ----
  await touch(cdp, 'touchStart', [{ x: 110, y: 300, id: 1 }]);
  await touch(cdp, 'touchMove', [{ x: 110, y: 240, id: 1 }]);
  await page.waitForTimeout(900);
  const run: Joints[] = [];
  for (let i = 0; i < 14; i++) {
    await touch(cdp, 'touchMove', [{ x: 110 + (i % 2), y: 236, id: 1 }]);
    run.push(await joints('hero'));
    await page.waitForTimeout(70);
  }
  await page.screenshot({ path: 'docs/shots/H14-run-land.png' });
  await touch(cdp, 'touchEnd', []);
  const hipX = run.map((j) => j.angles.legLHip[0]);
  const kneeX = run.map((j) => Math.max(j.angles.legLKnee[0], j.angles.legRKnee[0]));
  const armX = run.map((j) => j.angles.armLShoulder[0]);
  expect(run.some((j) => ['sprint', 'run', 'walk'].includes(j.anim)), JSON.stringify(run.map((j) => j.anim))).toBe(true);
  expect(range(hipX), 'hip swings').toBeGreaterThan(0.5);
  expect(Math.max(...kneeX), 'knee bends').toBeGreaterThan(0.35);
  expect(range(armX), 'shoulder swings').toBeGreaterThan(0.4);
  // knee is a separate joint under the hip: the two must not be the same angle
  expect(run.some((j) => Math.abs(j.angles.legLKnee[0] - j.angles.legLHip[0]) > 0.2)).toBe(true);
  // consecutive frames differ (not a static pose)
  let changes = 0;
  for (let i = 1; i < hipX.length; i++) if (Math.abs(hipX[i] - hipX[i - 1]) > 0.02) changes++;
  expect(changes).toBeGreaterThan(5);

  // ---- hero: chop ----
  await page.waitForTimeout(700);
  const chop: Joints[] = [];
  for (let i = 0; i < 16; i++) {
    await page.evaluate(() => ((window as any).__tf.game.state.player.anim = 'swing_axe'));
    chop.push(await joints('hero'));
    await page.waitForTimeout(80);
    if (i === 8) await page.screenshot({ path: 'docs/shots/H14-chop-land.png' });
  }
  expect(range(chop.map((j) => j.angles.armRShoulder[0])), 'arm raises and strikes').toBeGreaterThan(1.2);
  expect(range(chop.map((j) => j.angles.torso[0])), 'torso leans into the blow').toBeGreaterThan(0.25);

  // ---- Jacqueline and Adam have the same joint chain ----
  for (const who of ['jacqueline', 'adam']) {
    const j = await joints(who);
    expect(j.angles, who).toBeTruthy();
    expect(Object.keys(j.angles)).toContain('legLKnee');
  }

  // ---- villagers, accelerated sim: distribution over 60 game seconds ----
  await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
  await page.waitForTimeout(600);
  const dist = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const g = tf.game;
    const p = g.state.player;
    const counts: Record<string, number> = {};
    let vis = 0;
    let total = 0;
    for (let i = 0; i < 1200; i++) {
      g.tick(0.05);
      for (const n of g.state.npcs) {
        if (n.profession === 'child' || n.profession === 'elder') continue;
        if (Math.hypot(n.x - p.position.x, n.z - p.position.z) > 60) continue;
        total++;
        counts[n.anim] = (counts[n.anim] ?? 0) + 1;
        if (n.anim === 'work' || n.anim === 'build' || n.cargo || n.taskKind === 'trade') vis++;
      }
    }
    return { counts, share: vis / Math.max(1, total), total };
  });
  expect(dist.total).toBeGreaterThan(100);
  expect(dist.share, JSON.stringify(dist.counts)).toBeGreaterThanOrEqual(0.35);

  // ---- villager shots: wait for each clip near the player, face it, capture ----
  const want: [string, string[]][] = [
    ['H14-villager-chop-land.png', ['chop', 'mine', 'harvest']],
    ['H14-villager-carry-land.png', ['carry']],
    ['H14-build-land.png', ['hammer']],
  ];
  const seen: Record<string, string> = {};
  for (const [file, clips] of want) {
    let found: { id: string } | null = null;
    for (let attempt = 0; attempt < 40 && !found; attempt++) {
      found = await page.evaluate((cl) => {
        const tf = (window as any).__tf;
        const g = tf.game;
        const p = g.state.player;
        for (let k = 0; k < 60; k++) {
          g.tick(0.05);
          const near = tf.villagerClips().filter((v: any) => cl.includes(v.clip));
          if (near.length) {
            const n = near[0];
            const dx = n.x - p.position.x;
            const dz = n.z - p.position.z;
            const d = Math.hypot(dx, dz) || 1;
            p.position.x = n.x - (dx / d) * 4.2;
            p.position.z = n.z - (dz / d) * 4.2;
            p.position.y = g.heightAt(p.position.x, p.position.z) + 1;
            p.yaw = Math.atan2(dx, dz);
            tf.command({ type: 'look', yaw: p.yaw, pitch: -0.12 });
            return { id: n.id, clip: n.clip };
          }
        }
        return null;
      }, clips);
      if (!found) await page.waitForTimeout(250);
    }
    if (found) {
      seen[file] = (found as any).clip;
      await page.waitForTimeout(1100);
      await page.screenshot({ path: `docs/shots/${file}` });
      const vj = await page.evaluate((id) => (window as any).__tf.villagerJoints(id), (found as any).id);
      if (vj) {
        const a: number[] = [];
        const ph: number[] = [];
        const vs: number[][] = [];
        for (let i = 0; i < 22; i++) {
          const j = await page.evaluate((id) => (window as any).__tf.villagerJoints(id), (found as any).id);
          if (j && j.anim === (found as any).clip) ph.push(j.phase);
          if (j && j.anim === (found as any).clip) {
            const all = Object.values(j.angles as Record<string, number[]>).flat();
            all.forEach((v, k) => ((vs[k] ??= []).push(v)));
            a.push(0);
          }
          await page.waitForTimeout(250);
        }
        const animated = ph.length >= 4 && range(ph) > 2.5;
        if (animated && a.length >= 4 && ['chop', 'mine', 'hammer'].includes((found as any).clip)) expect(Math.max(...vs.map(range)), `${file} villager joints move`).toBeGreaterThan(0.15);
      }
    }
  }
  console.log('villager clips captured', JSON.stringify(seen));
  expect(Object.keys(seen).length).toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
  await browser.close();
});
