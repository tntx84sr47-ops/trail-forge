/* S-c194c36 — Family, real client 956x440: each net that lands on a dizzy touched boar (a big creature) adds a small
   gold star over its head, as on a boss (S-a94c516). Shot: docs/shots/mob-hit-stars-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const net = (page: Page, id: string) =>
  page.evaluate((id) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const m = st.combat.mobs.find((q: any) => q.uid === 'qa_boar');
    const sx = m.x - 6, sz = m.z;
    st.projectiles.push({ id, kind: 'net', x: sx, y: tf.heightAt(sx, sz) + 0.9, z: sz, vx: 18, vy: 0.6, vz: 0, life: 2 });
  }, id);

test('S-c194c36: a small star over a dizzy boar per hit', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightAid', '1');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.1 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    const x = p.x + 0.8, z = p.z + 4.5;
    st.combat.mobs.push({ uid: 'qa_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: Math.PI / 2, mode: 'stagger', t: 0, bar: 1e6, barMax: 1e6, home: { x, z }, target: null });
    const hold = () => {
      const m = st.combat.mobs.find((q: any) => q.uid === 'qa_boar');
      if (m) { m.x = x; m.z = z; m.y = tf.heightAt(x, z); m.mode = 'stagger'; m.t = 0.2; m.yaw = Math.PI / 2; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.dizzy.active), { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  const bar = () => page.evaluate(() => (window as any).__tf.state.combat.mobs.find((q: any) => q.uid === 'qa_boar')?.bar ?? -1);
  const stars = () => page.evaluate(() => (window as any).__tfB1.dizzyStars.hitStars as number);
  const s0 = await stars();
  for (const id of ['qa_n1', 'qa_n2', 'qa_n3']) {
    const b = await bar();
    await net(page, id);
    await expect.poll(bar, { timeout: 30_000, intervals: [50] }).toBeLessThan(b);
  }
  await expect.poll(async () => (await stars()) - s0, { timeout: 10_000 }).toBe(3);
  const meshes = await page.evaluate(() => {
    let n = 0;
    for (const l of (window as any).__tfB1.layers()) l.traverse?.((o: any) => { if (o.name === 'b1DizzyHitStar') n++; });
    return n;
  });
  expect(meshes).toBe(3);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/mob-hit-stars-956x440.png' });
  await browser.close();
});
