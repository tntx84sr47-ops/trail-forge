/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-C2c in the real game: by day, villagers with nothing to do sit down for a while on a seat round the hearth
 * (or the village middle) facing in, instead of standing about. Waits for a seated villager (a new branch of the
 * villagers' behaviour tree), looks at them, and checks the client draws them seated. 956x440 emulated touch
 * (not an iPhone). Shot: docs/shots/world-wc2c-rest-956x440.png.
 */
test('by day an idle villager sits down round the hearth', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('meadow');
    (window as any).__wc2cVillages = ['meadow', 'forest', 'ridge'];
  });
  let shot = false;
  for (let attempt = 0; attempt < 3 && !shot; attempt++) {
    let r: any = null;
    for (let i = 0; i < 40 && !r; i++) {
      await page.waitForTimeout(300);
      r = await page.evaluate((i: number) => {
        const tf = (window as any).__tf;
        tf.state.timeOfDay = 0.42;
        tf.state.weather = 'clear';
        if (i % 6 === 5) tf.goVillageCenter(['forest', 'ridge', 'meadow'][Math.floor(i / 6) % 3]);
        // software GL runs the game far slower than real time: fast-forward 20 game seconds (councils every 8 s)
        for (let k = 0; k < 200; k++) tf.tick(0.1);
        const n = tf.state.npcs.find((x: any) => x.villageId !== 'lakeside' && x.anim === 'idle' && String(x.taskTargetId ?? '').startsWith('rest:') && Math.hypot(x.tx - x.x, x.tz - x.z) < 0.7);
        return n ? { id: n.id, x: n.x, z: n.z, v: n.villageId, prof: n.profession, seat: n.taskTargetId } : null;
      }, i);
    }
    console.log('W-C2c seated', JSON.stringify(r));
    if (!r) continue;
    await page.evaluate(async (n: any) => {
      const st = document.createElement('style');
      st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
      document.head.appendChild(st);
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      // a clear spot 5–7 m away, as much in front of them as possible (they sit facing the hearth / the middle)
      const v = tf.state.villages.find((q: any) => q.id === n.v);
      const h = v.buildings.find((b: any) => b.type === 'hearth' && b.stage === 'done');
      const c = h ? { x: h.x, z: h.z } : v.center;
      const front = Math.atan2(c.x - n.x, c.z - n.z);
      const R: Record<string, number> = { house: 2.3, warehouse: 2.6, market: 2.6, hall: 3.3, tower: 1.8, workshop: 1.9, forge: 1.9, well: 0.9, hearth: 1.1, shrine: 1.1 };
      const clear = (x: number, z: number) =>
        v.buildings.every((b: any) => b.stage !== 'done' || !R[b.type] || Math.hypot(b.x - x, b.z - z) > R[b.type] + 1.6) &&
        tf.heightAt(x, z) > tf.heightAt(n.x, n.z) - 0.6; // not down in the lake
      let best: any = null;
      for (const d of [5, 6, 7]) for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const x = n.x + Math.sin(a) * d;
        const z = n.z + Math.cos(a) * d;
        // the line of sight must be clear too
        let ok = clear(x, z);
        for (let t = 0.3; ok && t < 0.9; t += 0.2) ok = clear(n.x + (x - n.x) * t, n.z + (z - n.z) * t);
        const off = Math.abs(Math.atan2(Math.sin(a - front), Math.cos(a - front)));
        if (ok && (!best || off < best.off)) best = { x, z, off };
      }
      p.x = best ? best.x : n.x + 5;
      p.z = best ? best.z : n.z;
      p.y = tf.heightAt(p.x, p.z) + 1;
      // the horses wait behind the camera, out of the frame (they follow the hero)
      for (const hs of tf.state.horses ?? []) {
        const dl2 = Math.hypot(n.x - p.x, n.z - p.z) || 1;
        hs.x = p.x + ((n.z - p.z) / dl2) * 15; // 15 m off to the side
        hs.z = p.z - ((n.x - p.x) / dl2) * 15;
      }
      for (let k = 0; k < 15; k++) {
        const yaw = Math.atan2(n.x - p.x, n.z - p.z) + 0.22; // a little to the side: the hero does not cover them
        tf.command({ type: 'look', yaw, pitch: -0.1 });
        tf.state.player.yaw = yaw;
        tf.state.timeOfDay = 0.42;
        await new Promise((res) => setTimeout(res, 100));
      }
    }, r);
    const still = await page.evaluate((id: string) => {
      const n = (window as any).__tf.state.npcs.find((x: any) => x.id === id);
      return String(n.taskTargetId ?? '').startsWith('rest:') && n.anim === 'idle';
    }, r.id);
    console.log('W-C2c still seated at the shot', still);
    if (still) {
      await page.screenshot({ path: 'docs/shots/world-wc2c-rest-956x440.png' });
      shot = true;
      break;
    }
  }
  expect(shot, 'a seated villager, still seated at the shot').toBe(true);
  await browser.close();
});
