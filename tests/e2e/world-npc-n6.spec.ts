/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD N6 in the real game: a villager working the village yard (no node near). Before: swings an axe at thin air
 * somewhere near the centre, and only the 1–3 nearest villagers are drawn. After: at the yard spot facing the pile
 * (chopping block + log / stone / fibre bundle drawn in front), the right tool, up to 8 villagers drawn.
 * SHOT env = before / after. 956x440 emulated touch (not an iPhone). Default client world: v1 seed 42; tries Meadow, then the other villages.
 */
const SHOT = process.env.SHOT ?? 'after';
test('real village: a yard worker and the villagers around', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('meadow');
  });
  let r: any = null;
  for (let i = 0; i < 45 && !r; i++) {
    await page.waitForTimeout(2000);
    r = await page.evaluate((i: number) => {
      const tf = (window as any).__tf;
      tf.state.timeOfDay = 0.42;
      if (i % 10 === 9) tf.goVillageCenter(['lakeside', 'forest', 'ridge', 'meadow'][Math.floor(i / 10) % 4]);
      const p = tf.state.player.position;
      const w = tf.state.npcs.find((n: any) => Math.hypot(n.x - p.x, n.z - p.z) < 40 && n.taskKind === 'yard' && String(n.taskTargetId).startsWith('yard:') && n.anim === 'work');
      return w ? { id: w.id, v: w.villageId, x: w.x, z: w.z, yaw: w.yaw, target: w.taskTargetId, prof: w.profession } : null;
    }, i).catch(() => null);
  }
  expect(r).not.toBeNull();
  const info = await page.evaluate(async (r: any) => {
    const tf = (window as any).__tf;
    const w = tf.state.npcs.find((n: any) => n.id === r.id);
    // hold the worker at work for the shot
    w.workT = 60; w.anim = 'work';
    const p = tf.state.player.position;
    // camera: 4.5 m to the worker's right-front, looking at the work point
    const yaw = w.yaw;
    const wx = w.x + Math.sin(yaw) * 0.8, wz = w.z + Math.cos(yaw) * 0.8;
    // camera on the village side of the worker (the centre is dry; Lakeside's yard is near the shore)
    const vc = tf.state.villages.find((v: any) => v.id === w.villageId).center;
    const toC = Math.atan2(vc.x - wx, vc.z - wz);
    // before: the old work points sit 3–8 m from the centre, so the camera stands on the outer side (the centre side is
    // inside the campfire / houses); after: the yard spot is 7.5 m out, often by the shore, so it stands on the centre side
    const side = r.before ? toC + Math.PI + 0.9 : toC + 0.9;
    const px = wx + Math.sin(side) * 2.2, pz = wz + Math.cos(side) * 2.2;
    p.x = px; p.z = pz; p.y = tf.heightAt(px, pz) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(wx - px, wz - pz) + 0.75, pitch: -0.3 }); // worker right of the hero
    await new Promise((res) => setTimeout(res, 2500));
    const st = document.createElement('style');
    st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(st);
    await new Promise((res) => setTimeout(res, 400));
    const near = tf.state.npcs.filter((n: any) => Math.hypot(n.x - p.x, n.z - p.z) < 80).length;
    let far = 0;
    let full = 0;
    tf.scene.traverseVisible((o: any) => { if (o.name === 'npc-far') far++; if (o.userData?.poser && o.userData?.yardProps) full++; });
    return { near, far, full, worker: { anim: w.anim, task: w.taskTargetId, prof: w.profession } };
  }, { ...r, before: SHOT === 'before' });
  await page.screenshot({ path: `docs/shots/${process.env.SHOTNAME ?? 'world-npc-n6'}-${SHOT}-956x440.png` });
  console.log(JSON.stringify({ r, info }));
  await browser.close();
});
