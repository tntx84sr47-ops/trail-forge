/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ2 stage 1 in the real game: the villagers' day. At dusk the village gathers round the hearth for supper
 * (sitting on stools); deep in the night everyone but the guards is in bed indoors (not drawn, nobody to talk to
 * through the wall). SHOT env = before / after (before = main without WQ2: villagers keep working or sit wherever
 * they stand). 956x440 emulated touch (not an iPhone). Default client world: v1 seed 42, Meadow.
 */
const SHOT = process.env.SHOT ?? 'after';
const NAME = process.env.SHOTNAME ?? 'world-wq2-day';
const hideHud = () => {
  const st = document.createElement('style');
  st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
  document.head.appendChild(st);
};

test('real village: supper round the hearth at dusk, asleep indoors at night', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.8;
    tf.state.weather = 'clear';
    tf.goVillageCenter('meadow');
  });
  // dusk: wait until the village sits round the fire
  let dusk: any = null;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1500);
    dusk = await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.8;
      // W24: step the sim (5 s) as well as waiting — headless WebGL can run at ~2 fps, and with the 0.05 s frame cap
      // real time alone gives the villagers ~0.1 sim-s per second, too little to reach the hearth
      for (let k = 0; k < 50; k++) { tf.state.timeOfDay = 0.8; tf.tick(0.1); }
      const v = tf.state.villages.find((x: any) => x.id === 'meadow');
      const ms = tf.state.npcs.filter((n: any) => n.villageId === v.id);
      const seated = ms.filter((n: any) => String(n.taskTargetId).startsWith('day:supper:') && n.anim === 'idle').length;
      return { seated, total: ms.length };
    }).catch(() => null);
    if (dusk && dusk.seated >= Math.max(3, dusk.total - 3)) break;
  }
  console.log('dusk', JSON.stringify(dusk));
  if (SHOT === 'after') expect(dusk.seated).toBeGreaterThanOrEqual(3);
  const shotDusk = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((x: any) => x.id === 'meadow');
    const h = v.buildings.find((b: any) => b.type === 'hearth') ?? { x: v.center.x, z: v.center.z };
    const p = tf.state.player.position;
    // camera 7 m from the hearth on the side away from the nearest house
    // the side of the hearth with the most open ground (no house between the camera and the fire)
    let a = 0;
    let best = -1;
    for (let k = 0; k < 24; k++) {
      const t = (k / 24) * Math.PI * 2;
      let m = 99;
      for (let r = 2; r <= 10; r += 1) {
        for (const b of v.buildings) {
          if (b === h || b.stage !== 'done' || b.type === 'field') continue;
          m = Math.min(m, Math.hypot(h.x + Math.sin(t) * r - b.x, h.z + Math.cos(t) * r - b.z));
        }
      }
      if (m > best) { best = m; a = t; }
    }
    (window as any).__dayCamA = a;
    for (const hs of tf.state.horses ?? []) { if (Math.hypot(hs.x - h.x, hs.z - h.z) < 15 && !hs.mounted) { hs.x = h.x - Math.sin(a) * 25; hs.z = h.z - Math.cos(a) * 25; } } // the horse off the shot
    p.x = h.x + Math.sin(a) * 6.5; p.z = h.z + Math.cos(a) * 6.5; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(h.x - p.x, h.z - p.z) + 0.42, pitch: -0.5 });
    await new Promise((res) => setTimeout(res, 2500));
    return { hearth: [h.x, h.z] };
  });
  await page.evaluate(hideHud);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/shots/${NAME}-dusk-${SHOT}-956x440.png` });
  console.log('dusk-draw', JSON.stringify(await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const rigs: any[] = [];
    tf.scene.traverseVisible((o: any) => { if ((o.userData?.poser && o.userData?.yardProps) || o.name === 'npc-far') rigs.push([o.name, +o.position.x.toFixed(1), +o.position.z.toFixed(1), o.userData?.clip]); });
    const ms = tf.state.npcs.filter((n: any) => n.villageId === 'meadow').map((n: any) => [n.id, n.taskTargetId, n.anim, +Math.hypot(n.x - p.x, n.z - p.z).toFixed(1), +n.x.toFixed(1), +n.z.toFixed(1)]);
    const si = tf.sceneInfo(); return { rigs, ms, pressure: si.pressure, calls: si.drawCalls, shadows: si.shadows };
  })));
  // night: in bed indoors
  await page.evaluate(() => { document.querySelectorAll('style').forEach((s) => { if (s.textContent?.includes('#hud, #panel')) s.remove(); }); });
  let night: any = null;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1500);
    night = await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.96;
      for (let k = 0; k < 50; k++) { tf.state.timeOfDay = 0.96; tf.tick(0.1); } // W24: step the sim too (see dusk)
      const v = tf.state.villages.find((x: any) => x.id === 'meadow');
      const ms = tf.state.npcs.filter((n: any) => n.villageId === v.id);
      const abed = ms.filter((n: any) => String(n.taskTargetId).startsWith('day:abed:'));
      const awake = ms.filter((n: any) => n.profession !== 'guard' && !String(n.taskTargetId).startsWith('day:abed:'));
      let drawnAbed = 0;
      const ids = new Set(abed.map((n: any) => n.id));
      // a drawn villager (full rig or 1-mesh far figure) standing where a sleeper lies = drawn through the wall
      tf.scene.traverseVisible((o: any) => {
        if (!(o.userData?.poser && o.userData?.yardProps) && o.name !== 'npc-far') return;
        if (abed.some((n: any) => Math.hypot(o.position.x - n.x, o.position.z - n.z) < 0.4)) drawnAbed++;
      });
      return { abed: abed.length, awake: awake.length, total: ms.length, drawnAbed, near: tf.state.nearNativeId && ids.has(tf.state.nearNativeId) };
    }).catch(() => null);
    if (night && night.awake === 0) break;
  }
  console.log('night', JSON.stringify(night));
  if (SHOT === 'after') {
    expect(night.abed).toBeGreaterThanOrEqual(Math.ceil(night.total * 0.6));
    expect(night.drawnAbed).toBe(0);
    expect(night.near).toBeFalsy();
  }
  await page.evaluate(async (hx: number[]) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const a = (window as any).__dayCamA ?? 0;
    p.x = hx[0]! + Math.sin(a) * 6.5; p.z = hx[1]! + Math.cos(a) * 6.5; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(hx[0]! - p.x, hx[1]! - p.z) + 0.42, pitch: -0.5 });
    await new Promise((res) => setTimeout(res, 2500));
  }, shotDusk.hearth);
  await page.evaluate(hideHud);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/shots/${NAME}-night-${SHOT}-956x440.png` });
  await browser.close();
});
