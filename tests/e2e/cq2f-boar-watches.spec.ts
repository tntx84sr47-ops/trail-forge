/* CQ2-f — daylight temperament in the real client (Hardcore, 956x440): an unhit boar 12 m away stands and watches by
   day (no wind-up in 10 s); step within 7 m and it charges.
   Shot: docs/shots/cq2f-boar-watches-956x440.png (the boar watching from 12 m). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('CQ2-f: by day a boar watches from afar; close in and it charges', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.timeOfDay = 0.45;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const yaw = 0.6;
    tf.command({ type: 'look', yaw, pitch: -0.12 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    st.combat.mobs = [];
    const x = p.x + Math.sin(yaw) * 12;
    const z = p.z + Math.cos(yaw) * 12;
    st.combat.mobs.push({ uid: 'cq2f_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'idle', t: 0, bar: 150, barMax: 150, home: { x, z } });
  });
  const sample = () =>
    page.evaluate(() => {
      const st = (window as any).__tf.state;
      st.timeOfDay = 0.45;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const m = st.combat.mobs.find((q: any) => q.uid === 'cq2f_boar');
      const p = st.player.position;
      return { mode: m?.mode ?? 'gone', d: m ? Math.hypot(m.x - p.x, m.z - p.z) : -1, t: st.simTime as number };
    });
  const t0 = (await sample()).t;
  let wound = false;
  let s = await sample();
  while (s.t - t0 < 10) {
    if (s.mode === 'telegraph' || s.mode === 'attack') wound = true;
    await page.waitForTimeout(150);
    s = await sample();
  }
  console.log('CQ2-f boar by day from 12 m', s, { wound });
  await page.screenshot({ path: 'docs/shots/cq2f-boar-watches-956x440.png' });
  expect(wound).toBe(false);
  expect(s.d).toBeGreaterThan(7);
  // step to 5 m: it charges
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const m = st.combat.mobs.find((q: any) => q.uid === 'cq2f_boar');
    const p = st.player.position;
    const a = Math.atan2(p.x - m.x, p.z - m.z);
    p.x = m.x + Math.sin(a) * 5;
    p.z = m.z + Math.cos(a) * 5;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  const t1 = (await sample()).t;
  let charged = false;
  for (let i = 0; i < 60 && !charged; i++) {
    const q = await sample();
    if (q.mode === 'telegraph' || q.mode === 'attack') charged = true;
    if (q.t - t1 > 8) break;
    await page.waitForTimeout(120);
  }
  console.log('CQ2-f boar at 5 m charged', charged);
  expect(charged).toBe(true);
  await browser.close();
});
