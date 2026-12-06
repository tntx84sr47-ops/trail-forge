/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-C2a in the real game: builders at a village construction site work at the wall. Before, they stopped up to
 * 2.3 m out and walked in place (no progress) for minutes. Samples every villager for ~12 game seconds: no 'walk' frame
 * without movement, and a builder reaches 'build'. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wc2a-builders-956x440.png.
 */
test('builders at a construction site build instead of walking in place', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
  });
  // a village with a live project and a builder on it
  let site: any = null;
  for (let i = 0; i < 60 && !site; i++) {
    site = await page.evaluate((i: number) => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.42;
      const vs = tf.state.villages.filter((v: any) => v.project);
      const v = vs[i % Math.max(1, vs.length)] ?? tf.state.villages[i % tf.state.villages.length];
      if (i % 5 === 0) tf.goVillageCenter(v.id);
      for (const k of Object.keys(v.stock)) v.stock[k] = Math.max(v.stock[k], 400); // materials on hand: builders never wait for stock here
      const b = v.project && v.buildings.find((x: any) => x.id === v.project.buildingId);
      const builders = tf.state.npcs.filter((n: any) => n.villageId === v.id && n.taskKind === 'build' && b && n.taskTargetId === b.id);
      return b && builders.length ? { v: v.id, b: { x: b.x, z: b.z, type: b.type, stage: b.stage }, n: builders.length } : null;
    }, i);
    if (!site) await page.waitForTimeout(1500);
  }
  console.log('W-C2a site', JSON.stringify(site));
  expect(site, 'a village builds something').toBeTruthy();
  const stats = { frames: 0, walkInPlace: 0, build: 0 };
  let prev: Record<string, [number, number, string]> = {};
  for (let i = 0; i < 120 && !(i >= 40 && stats.build > 0); i++) {
    await page.waitForTimeout(300);
    const now: Record<string, [number, number, string]> = await page.evaluate((vid: string) => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.42;
      const o: Record<string, [number, number, string]> = {};
      for (const n of tf.state.npcs) if (n.villageId === vid) o[n.id] = [n.x, n.z, n.taskKind === 'build' && n.anim !== 'walk' ? 'building' : n.anim];
      return o;
    }, site.v);
    for (const [id, [x, z, a]] of Object.entries(now)) {
      const p = prev[id];
      stats.frames++;
      if (a === 'building') stats.build++;
      // a 300 ms sample apart: walking means moving at least a few cm
      if (p && a === 'walk' && p[2] === 'walk' && Math.hypot(x - p[0], z - p[1]) < 0.02) stats.walkInPlace++;
    }
    prev = now;
  }
  await page.evaluate(async (s: any) => {
    const st = document.createElement('style');
    st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(st);
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = s.b.x + 7;
    p.z = s.b.z - 7;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.command({ type: 'look', yaw: Math.atan2(s.b.x - p.x, s.b.z - p.z), pitch: -0.25 });
    await new Promise((r) => setTimeout(r, 1500));
  }, site);
  await page.screenshot({ path: 'docs/shots/world-wc2a-builders-956x440.png' });
  console.log('W-C2a', JSON.stringify(stats));
  expect(stats.walkInPlace, 'no villager walks in place').toBe(0);
  expect(stats.build, 'builders work at the wall').toBeGreaterThan(0);
  await browser.close();
});
