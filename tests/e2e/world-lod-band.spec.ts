/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-A1 in the real game: the hero sways ±3 m around a village house's LOD edges (40 m and 80 m) for 3 s each. We
 * count how often the house's mesh is rebuilt (dropped and re-created = the strobe the owner saw). Before: every
 * crossing (many per second); after: at most one per edge. SHOT env = before / after; shot of the village at ~80 m.
 * 956x440 emulated touch (not an iPhone). Default client world: v1 seed 42, Meadow.
 */
const SHOT = process.env.SHOT ?? 'after';
const NAME = process.env.SHOTNAME ?? 'world-wa1-lod';

test('village house at a LOD edge: no strobe', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const target = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.4;
    tf.state.weather = 'clear';
    const v = tf.state.villages.find((x: any) => x.id === 'meadow');
    const b = tf.state.builds.find((x: any) => x.native && x.villageBuildingType === 'house' && Math.hypot(x.x - v.center.x, x.z - v.center.z) < 30);
    return { x: b.x, z: b.z, vx: v.center.x, vz: v.center.z };
  });
  const result: Record<string, { rebuilds: number; seen: number; frames: number }> = {};
  for (const edge of [40, 80]) {
    result[`rebuilds@${edge}`] = await page.evaluate(async ({ t, edge }: any) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      // stand on the side away from the village so nothing else is in the way, then sway along the line
      const a = Math.atan2(t.x - t.vx, t.z - t.vz);
      const at = (d: number) => { p.x = t.x + Math.sin(a) * d; p.z = t.z + Math.cos(a) * d; p.y = tf.heightAt(p.x, p.z) + 0.1; };
      const find = () => {
        let o: any = null;
        tf.scene.traverse((m: any) => { if (m.userData && m.userData.lod !== undefined && Math.hypot(m.position.x - t.x, m.position.z - t.z) < 0.3) o = m; });
        return o;
      };
      at(edge - 6);
      await new Promise((r) => setTimeout(r, 1500));
      let last = find();
      let rebuilds = 0;
      let seen = 0;
      let frames = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 3000) {
        at(edge + Math.sin((performance.now() - t0) / 120) * 3);
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        const o = find();
        if (o !== last) rebuilds++;
        if (o) seen++;
        frames++;
        last = o;
      }
      return { rebuilds, seen, frames };
    }, { t: target, edge });
  }
  console.log('W-A1', SHOT, JSON.stringify(result));
  if (SHOT === 'after') {
    for (const k of ['rebuilds@40', 'rebuilds@80']) {
      expect(result[k]!.seen, `${k}: the house is drawn the whole time`).toBe(result[k]!.frames);
      expect(result[k]!.rebuilds, k).toBeLessThanOrEqual(1);
    }
  }
  await page.evaluate(async (t: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const a = Math.atan2(t.x - t.vx, t.z - t.vz);
    p.x = t.vx + Math.sin(a) * 82; p.z = t.vz + Math.cos(a) * 82; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(t.vx - p.x, t.vz - p.z), pitch: -0.12 });
    await new Promise((r) => setTimeout(r, 2500));
    const s = document.createElement('style');
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
    await new Promise((r) => setTimeout(r, 400));
  }, target);
  await page.screenshot({ path: `docs/shots/${NAME}-${SHOT}-956x440.png` });
  await browser.close();
});
