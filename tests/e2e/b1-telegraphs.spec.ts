/* B1 K3 — readable telegraphs and dodging in the real client (956x440; SwiftShader proves correctness, not GPU time).
   1) Five boss telegraphs (cone / strip / circle across 5 bosses) drawn as the real hit area — screenshots.
   2) Hardcore dodge by real touch: the Hermit Crab winds up on the player, a real left-stick drag walks out of the
      marked area, the blow lands on empty ground and health stays.
   3) Family: a calmed-a-bit boss shows a soft "✨" mark (no numbers). */
import { test, expect, type Page } from '@playwright/test';
import { launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const ARENA: Record<string, { x: number; z: number }> = {
  boss_tinnik: { x: 255, z: -195 },
  boss_breakwood: { x: -440, z: -120 },
  boss_thorn_queen: { x: -380, z: -400 },
  boss_murk_guardian: { x: -520, z: -280 },
  boss_artel_golem: { x: -650, z: -385 },
  boss_hermit_crab: { x: 735, z: 470 },
  boss_lost_lights_turtle: { x: 640, z: 545 },
};
const stats = (page: Page) => page.evaluate(() => ({ ...(window as any).__tfB1.feel }));
const go = (page: Page, x: number, z: number, family: boolean) =>
  page.evaluate(
    ([x, z, family]) => {
      const tf = (window as any).__tf;
      if (tf.state.combat) tf.state.combat.bosses.length = 0; // one boss at a time
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 0.1;
      tf.state.familyMode = family;
      tf.state.parental.hardcoreUnlocked = !family; // K7: Hardcore = Family off + unlock
      tf.state.timeOfDay = 0.5;
      tf.state.vitals.hp = tf.state.vitals.maxHp;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
    },
    [x, z, family] as [number, number, boolean],
  );
const waitBoss = (page: Page, id: string) =>
  page.waitForFunction((id) => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === id), id, { timeout: 30_000 });
/** Stand `dist` m in front of the boss, looking at it from a little above. */
const faceBoss = (page: Page, id: string, dist: number) =>
  page.evaluate(
    ([id, dist]) => {
      const tf = (window as any).__tf;
      const b = tf.state.combat.bosses.find((x: any) => x.id === id);
      const p = tf.state.player.position;
      p.x = b.x - dist;
      p.z = b.z;
      p.y = tf.heightAt(p.x, p.z) + 0.1;
      tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.35 });
    },
    [id, dist] as [string, number],
  );
const clearCards = (page: Page) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });

test('B1 K3: five boss telegraphs drawn as the real hit area', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const shapes = new Set<string>();
  const want: Record<string, string> = { boss_tinnik: 'cone', boss_breakwood: 'strip', boss_thorn_queen: 'circle', boss_murk_guardian: 'strip', boss_artel_golem: 'circle' };
  for (const id of Object.keys(want)) {
    const a = ARENA[id]!;
    await go(page, a.x - 20, a.z, true);
    await waitBoss(page, id);
    // Phase 3 unlocks the strip and circle attacks (attacksFor: fromPhase); the bar matches phase 3.
    await page.evaluate((id) => {
      const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === id);
      b.phase = 3;
      b.bar = Math.round(b.barMax * 0.3);
    }, id);
    await faceBoss(page, id, 7);
    // Wait for the attack with the wanted shape (bosses cycle cone → strip → circle); keep the player in front.
    const n0 = (await stats(page)).telegraphs as number;
    for (let k = 0; k < 6; k++) {
      await page.waitForFunction((n0) => (window as any).__tfB1.feel.telegraphs > n0, n0 + k, { timeout: 40_000 });
      if ((await stats(page)).lastTele.shape === want[id]) break;
      await faceBoss(page, id, 7);
    }
    // Keep the player where the camera was and let the decal fill a little.
    await page.waitForTimeout(350);
    await clearCards(page);
    const t = (await stats(page)).lastTele;
    shapes.add(t.shape);
    console.log('B1 K3 telegraph', id, t.shape, 'r', t.radius, 'len', t.length);
    await page.screenshot({ path: `docs/shots/b1-tele-${id.replace('boss_', '')}-956x440.png` });
  }
  expect([...shapes].sort()).toEqual(['circle', 'cone', 'strip']);
  await browser.close();
});

test('B1 K3: Hardcore dodge by real touch — out of the marked area before the blow, no health lost', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const a = ARENA.boss_hermit_crab!;
  await go(page, a.x - 20, a.z, false);
  await waitBoss(page, 'boss_hermit_crab');
  let dodged = false;
  for (let tries = 0; tries < 8 && !dodged; tries++) {
    // 3.3 m: inside the claw reach (4.2 m) but a step from its edge — SwiftShader runs at a few FPS, so the reaction
    // time of the test rig is long; the telegraph floor (0.6 s in Hardcore) is not changed for it.
    await faceBoss(page, 'boss_hermit_crab', 3.3);
    const s0 = await stats(page);
    // The thumb is already on the stick (dead zone) — like a player ready to move; the dodge is one real drag.
    const stick = { x: 150, y: 330, id: 1 };
    await touch(cdp, 'touchStart', [stick]);
    await page.waitForFunction((n0) => (window as any).__tfB1.feel.telegraphs > n0, s0.telegraphs, { timeout: 30_000, polling: 16 });
    await touch(cdp, 'touchMove', [{ x: stick.x, y: stick.y + 90, id: 1 }]); // full stick down = walk away
    // Was the player really inside the marked area when it appeared? (same rule as shared inShapeAt)
    const inside = await page.evaluate(() => {
      const tf = (window as any).__tf;
      const t = (window as any).__tfB1.feel.lastTele;
      const p = tf.state.player.position;
      const dx = p.x - t.x;
      const dz = p.z - t.z;
      const d = Math.hypot(dx, dz);
      if (t.shape === 'circle') return d <= t.radius + 0.6;
      const fx = Math.sin(t.yaw);
      const fz = Math.cos(t.yaw);
      const along = dx * fx + dz * fz;
      if (t.shape === 'strip') return along >= 0 && along <= t.length && Math.abs(dx * fz - dz * fx) <= t.radius * 0.5;
      if (d > Math.max(t.radius, t.length)) return false;
      return d < 0.3 || along / d >= Math.cos(t.angle / 2);
    });
    const hp0 = await page.evaluate(() => (window as any).__tf.state.vitals.hp);
    // Keep walking until the blow has landed; note how far from the claw the player was at that moment.
    const atBlow = await page
      .waitForFunction(
        (n0) => {
          const f = (window as any).__tfB1.feel;
          if (f.attacks <= n0) return false;
          const p = (window as any).__tf.state.player.position;
          return { d: Math.hypot(p.x - f.lastTele.x, p.z - f.lastTele.z), reach: Math.max(f.lastTele.radius, f.lastTele.length) };
        },
        s0.attacks,
        { timeout: 10_000, polling: 16 },
      )
      .then((h) => h.jsonValue())
      .catch(() => null);
    await page.waitForTimeout(300);
    await touch(cdp, 'touchEnd', []);
    await page.waitForTimeout(300);
    const hp1 = await page.evaluate(() => (window as any).__tf.state.vitals.hp);
    const moved = await page.evaluate((ax) => (window as any).__tf.state.player.position.x < ax - 3.3 - 0.9, a.x);
    console.log('B1 K3 dodge try', JSON.stringify({ tries, inside, hp0: Math.round(hp0), hp1: Math.round(hp1), moved: !!moved, atBlow }));
    if (inside && moved && hp1 >= hp0) dodged = true;
  }
  expect(dodged).toBe(true);
  await page.screenshot({ path: 'docs/shots/b1-dodge-956x440.png' });
  await browser.close();
});

test('B1 K3: Family — a boss calmed a bit shows a soft sparkle, never a number', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const A = ARENA.boss_lost_lights_turtle!;
  await go(page, A.x + 30, A.z, true);
  await waitBoss(page, 'boss_lost_lights_turtle');
  // Pick up the first light (ring of 5 at 16 m, turn 0.3) and bring it back: the turtle calms by a fifth → "hit" → ✨.
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x;
    p.z = z;
    p.y = tf.heightAt(x, z) + 0.1;
  }, [A.x + Math.sin(0.3) * 16, A.z + Math.cos(0.3) * 16]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_lost_lights_turtle')?.m?.held ?? 0) >= 1, null, { timeout: 20_000 });
  const m0 = (await stats(page)).marks as number;
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_lost_lights_turtle');
    const p = tf.state.player.position;
    p.x = b.x - 3;
    p.z = b.z + 0.5;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.25 });
  });
  await page.waitForFunction((m0) => (window as any).__tfB1.feel.marks > m0, m0, { timeout: 20_000 });
  await page.waitForTimeout(250);
  await clearCards(page);
  const text = await page.evaluate(() => [...document.querySelectorAll('#b1CalmMarks .b1-calm-mark')].map((e) => e.textContent).join(''));
  expect(text).toContain('✨');
  expect(text).not.toMatch(/\d/);
  await page.screenshot({ path: 'docs/shots/b1-calm-mark-956x440.png' });
  await browser.close();
});
