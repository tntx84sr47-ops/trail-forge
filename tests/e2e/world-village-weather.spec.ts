/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ2 stage 2 in the real game: a storm in the working day sends the villagers under the eaves of the houses
 * (outdoor work stops); when it clears they go back to work. SHOT env = before / after (before = main without stage 2:
 * they keep chopping in the storm). 956x440 emulated touch (not an iPhone). Default client world: v1 seed 42, Meadow.
 */
const SHOT = process.env.SHOT ?? 'after';
const NAME = process.env.SHOTNAME ?? 'world-wq2-storm';

test('real village: a storm sends villagers under the eaves, clear weather back to work', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.33;
    tf.state.weather = 'storm';
    tf.goVillageCenter('meadow');
  });
  let st: any = null;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1500);
    st = await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.33;
      tf.state.weather = 'storm';
      for (let k = 0; k < 40; k++) { tf.state.timeOfDay = 0.33; tf.state.weather = 'storm'; tf.tick(0.05); } // 2 s of sim per poll: headless renders ~3 fps and dt is capped at 0.05 s
      const v = tf.state.villages.find((x: any) => x.id === 'meadow');
      const ms = tf.state.npcs.filter((n: any) => n.villageId === v.id && n.profession !== 'guard' && Math.hypot(n.x - v.center.x, n.z - v.center.z) <= 45);
      const eaves = ms.filter((n: any) => String(n.taskTargetId).startsWith('day:eaves:') && n.anim === 'idle');
      const working = ms.filter((n: any) => n.anim === 'work' || n.anim === 'build').length;
      return { eaves: eaves.length, near: ms.length, working, by: eaves.map((n: any) => String(n.taskTargetId).slice(10)) };
    }).catch(() => null);
    if (st && st.eaves >= Math.ceil(st.near * 0.7) && st.working === 0) break;
  }
  console.log('storm', JSON.stringify(st));
  if (SHOT === 'after') {
    expect(st.eaves).toBeGreaterThanOrEqual(Math.ceil(st.near * 0.6));
    expect(st.working).toBe(0);
  }
  // camera: in front of the house with the most villagers under its eaves, on their side
  await page.evaluate(async (by: string[]) => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((x: any) => x.id === 'meadow');
    const count: Record<string, number> = {};
    for (const id of by) count[id] = (count[id] ?? 0) + 1;
    const houses = v.buildings.filter((b: any) => b.stage === 'done' && b.type === 'house');
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
    const h = houses.find((b: any) => b.id === best) ?? houses[0];
    const under = tf.state.npcs.filter((n: any) => n.taskTargetId === `day:eaves:${h.id}`);
    const ax = under.reduce((s: number, n: any) => s + n.x, 0) / Math.max(1, under.length) || h.x + 3;
    const az = under.reduce((s: number, n: any) => s + n.z, 0) / Math.max(1, under.length) || h.z;
    const a = Math.atan2(ax - h.x, az - h.z);
    for (const hs of tf.state.horses ?? []) if (!hs.mounted && Math.hypot(hs.x - h.x, hs.z - h.z) < 20) { hs.x = h.x - Math.sin(a) * 25; hs.z = h.z - Math.cos(a) * 25; }
    const p = tf.state.player.position;
    p.x = h.x + Math.sin(a) * 8.5; p.z = h.z + Math.cos(a) * 8.5; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(h.x - p.x, h.z - p.z) + 0.3, pitch: -0.3 });
    await new Promise((res) => setTimeout(res, 2500));
    const s = document.createElement('style');
    s.id = 'wq2-hide';
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
    await new Promise((res) => setTimeout(res, 400));
  }, (st?.by ?? []) as string[]);
  await page.screenshot({ path: `docs/shots/${NAME}-${SHOT}-956x440.png` });
  // clear: back to work
  let back: any = null;
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1500);
    back = await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.34;
      tf.state.weather = 'clear';
      for (let k = 0; k < 40; k++) { tf.state.timeOfDay = 0.34; tf.state.weather = 'clear'; tf.tick(0.05); } // 2 s of sim per poll: headless renders ~3 fps and dt is capped at 0.05 s
      return tf.state.npcs.filter((n: any) => n.villageId === 'meadow' && String(n.taskTargetId).startsWith('day:eaves:')).length;
    });
    if (back === 0) break;
  }
  console.log('clear', back);
  if (SHOT === 'after') expect(back).toBe(0);
  await browser.close();
});
