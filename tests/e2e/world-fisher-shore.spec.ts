/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD N5 in the real game: Lakeside's fisher stands at the water's edge and fishes (rod overlay), facing the water.
 * The camera stands on land behind and to the side of the fisher. SHOT env = before / after (before: the village has
 * no fisher at all, the shot shows the same spot of shore). 956x440 emulated touch (not an iPhone).
 */
const SHOT = process.env.SHOT ?? 'after';
test('real village: the fisher at the shore', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('lakeside');
  });
  // let the village decide and the fisher walk out (the sim runs at real speed near the player)
  let r: any = null;
  for (let i = 0; i < 40 && !r; i++) {
    await page.waitForTimeout(2000);
    r = await page.evaluate((i: number) => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.42;
      for (let k = 0; k < 40; k++) { tf.state.timeOfDay = 0.42; tf.tick(0.05); } // 2 s of sim per poll: headless renders ~3 fps and dt is capped at 0.05 s
      const v = tf.state.villages.find((x: any) => x.id === 'lakeside');
      const f = tf.state.npcs.find((n: any) => n.villageId === 'lakeside' && n.profession === 'fisher' && n.taskTargetId === 'shore' && n.anim === 'work');
      return f ? { id: f.id, x: f.x, z: f.z, yaw: f.yaw, fishers: 1 } : i === 39 ? { none: true, cx: v.center.x, cz: v.center.z } : null;
    }, i).catch(() => null);
    if (r?.none && SHOT === 'after') r = null;
  }
  expect(r).not.toBeNull();
  const info = await page.evaluate(async (r: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    let fx = r.x, fz = r.z, yaw = r.yaw;
    if (r.none) {
      // before: no fisher anywhere; the same camera as the after shot (v1 seed 42 Lakeside: the fisher's shore spot)
      fx = 110.44; fz = -122.19; yaw = Math.PI / 3;
    }
    // camera spot: 5 m behind the fisher (away from the water) and 2.5 m to the side
    const px = fx - Math.sin(yaw) * 5 + Math.cos(yaw) * 2.5;
    const pz = fz - Math.cos(yaw) * 5 - Math.sin(yaw) * 2.5;
    p.x = px; p.z = pz; p.y = tf.heightAt(px, pz) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(fx + Math.sin(yaw) * 3 - px, fz + Math.cos(yaw) * 3 - pz), pitch: -0.18 });
    await new Promise((res) => setTimeout(res, 2500));
    const st = document.createElement('style');
    st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa { visibility: hidden !important; }';
    document.head.appendChild(st);
    await new Promise((res) => setTimeout(res, 300));
    const f = tf.state.npcs.find((n: any) => n.id === r.id);
    return { worldV: tf.state.worldV, fisher: f ? { anim: f.anim, task: f.taskTargetId } : null };
  }, r);
  await page.screenshot({ path: `docs/shots/world-fisher-shore-${SHOT}-956x440.png` });
  console.log(JSON.stringify({ r, info }));
  if (SHOT === 'after') expect(info.fisher?.task).toBe('shore'); // 'work', or idle in the 2 s rebait break
  await browser.close();
});
