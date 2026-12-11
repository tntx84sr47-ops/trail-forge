import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { launch } from './helpers/touch';

/** Vite /@fs path of a repo file, from this checkout (not a hard-coded clone path). */
const FS = (rel: string) => `/@fs${resolve(process.cwd(), rel)}`;
const MODS = { hook: FS('shared/world/earthworks-hook.ts'), bill: FS('shared/earthworks-bill.ts'), td: FS('shared/world/terrain-delta.ts') };

/**
 * T-36 WE10c: in a v2 world an earthwork command (the bill paid from the bag) raises the ground near the player and
 * the DRAWN ground follows: the terrain worker rebuilds and morphs (terrainLodStats.lastMaxDelta > 0). 956x440,
 * SwiftShader emulation (not an iPhone). Shots before/after.
 */
test('v2 earthwork: command → drawn ground rises at the project', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  // W15: earthworks are OFF until Viktor approves docs/world/EARTHWORKS-RULES.md; this spec drives the engine
  await page.evaluate(async (m) => (await import(m)).setEarthworksFeature(true), MODS.hook);
  await page.waitForTimeout(2500);
  const plan = await page.evaluate(async (m) => {
    const tf = (window as any).__tf;
    const g = (window as any).__TF.game;
    const hook = await import(m.hook);
    const bill = await import(m.bill);
    const td = await import(m.td);
    const s = g.state;
    s.labor.points = 400;
    s.inventory.push({ id: 'stone', qty: 400 }, { id: 'plank', qty: 200 }, { id: 'pick', qty: 1 });
    const ctx = hook.earthCtxForGame(g);
    const me = s.player.position;
    const yaw = s.player.yaw ?? 0;
    for (let d = 14; d <= 60; d += 3)
      for (let a = -1.2; a <= 1.2; a += 0.2) {
        const x = Math.round(me.x - Math.sin(yaw + a) * d);
        const z = Math.round(me.z - Math.cos(yaw + a) * d);
        const p = { x, z, yaw: 0.3, length: 16, width: 8, startY: Math.round((g.heightAt(x, z) + 1.6) * 100) / 100, grade: 0, crossfall: 0 };
        if (td.footprintProtection(p, ctx.protect, bill.EW.blend, bill.earthCircles(s))) continue;
        const q = bill.earthworkQuote(s, ctx, p);
        if (q.ok) return { p, hash: q.hash, h0: g.heightAt(x, z) };
      }
    return null;
  }, MODS);
  expect(plan, 'a free site within 60 m').not.toBeNull();
  // stand 14 m south of the site, facing it (forward = -sin/-cos of yaw), with no story card in front
  await page.evaluate((p) => {
    const tf = (window as any).__tf;
    const s = (window as any).__TF.game.state;
    if (s.story) s.story.card = null;
    if (s.quests?.scenes) s.quests.scenes.length = 0;
    document.querySelector<HTMLElement>('[data-story-skip], .story-skip')?.click();
    s.player.position.x = p.x;
    s.player.position.z = p.z + 30;
    s.player.yaw = 0;
    tf.command({ type: 'look', yaw: 0, pitch: -0.3 });
  }, plan!.p);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world2-we10c-before-956x440.png' });
  const stats0 = await page.evaluate(async () => ({ ...(await import('/src/render/world2/terrain-stream.ts')).terrainLodStats }));
  // quote again where the player now stands (the player is a protected circle; the hash binds the situation)
  const ok = await page.evaluate(async ({ p, m }) => {
    const g = (window as any).__TF.game;
    const hook = await import(m.hook);
    const bill = await import(m.bill);
    const q = bill.earthworkQuote(g.state, hook.earthCtxForGame(g), p);
    if (q.ok) (window as any).__tf.command({ type: 'earthwork', p, hash: q.hash, txId: 'e2e-ew' });
    return q.ok || `${q.reason} ` + JSON.stringify(bill.earthCircles(g.state).filter((c: any) => Math.hypot(c.x - p.x, c.z - p.z) < 30).map((c: any) => [c.why, Math.round(c.x - p.x), Math.round(c.z - p.z), c.r]));
  }, { p: plan!.p, m: MODS });
  expect(ok).toBe(true);
  // the command is applied on the next sim tick (slow software GL): wait for it instead of reading at once
  await expect.poll(async () => page.evaluate(() => (window as any).__TF.game.state.terrainDelta?.rev ?? 0), { timeout: 30_000 }).toBe(1);
  const after = await page.evaluate((p) => ({ rev: (window as any).__TF.game.state.terrainDelta?.rev ?? 0, h: (window as any).__TF.game.heightAt(p.x, p.z) }), plan!.p);
  expect(after.rev).toBe(1);
  expect(after.h - plan!.h0).toBeGreaterThan(0.8);
  await expect
    .poll(async () => page.evaluate(async () => (await import('/src/render/world2/terrain-stream.ts')).terrainLodStats.builds), { timeout: 20_000 })
    .toBeGreaterThan(stats0.builds);
  await page.waitForTimeout(2500); // morph
  const stats1 = await page.evaluate(async () => ({ ...(await import('/src/render/world2/terrain-stream.ts')).terrainLodStats }));
  console.log('WE10c drawn ground moved by', stats1.lastMaxDelta, 'm; game ground', (after.h - plan!.h0).toFixed(2), 'm');
  expect(stats1.lastMaxDelta, 'drawn ground moved').toBeGreaterThan(0.5);
  await page.screenshot({ path: 'docs/shots/world2-we10c-after-956x440.png' });
  await browser.close();
});
