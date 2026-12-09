/* S-cc5e354 — Family, real client 956x440 on Low graphics (headless Chromium renders in software, so the profile is
   always `soft` here): the dizzy stars and the hit stars over a staggered Tinnik are drawn 1.45× bigger in the brighter
   Low colours. Shot: docs/shots/dizzy-stars-low-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const net = (page: Page, id: string) =>
  page.evaluate((id) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((q: any) => q.uid === 'qa_dh');
    const sx = b.x - 6, sz = b.z;
    st.projectiles.push({ id, kind: 'net', x: sx, y: tf.heightAt(sx, sz) + 1.5, z: sz, vx: 18, vy: 1, vz: 0, life: 2 });
  }, id);

test('S-cc5e354: bigger, brighter boss stars on Low graphics', async () => {
  test.setTimeout(240_000);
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
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.15, pitch: -0.45 }); // look up: the ring sits over the boss's head
    const bx = p.x + 2.5, bz = p.z + 9;
    st.combat.bosses = [{ uid: 'qa_dh', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'stagger', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_dh');
      if (b && b.mode !== 'calmed') { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = 'stagger'; b.t = 0.3; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.bossDizzy.active), { timeout: 60_000 }).toBe(1);
  const look = () => page.evaluate(() => ({ boss: (window as any).__tf.state.combat.bosses[0]?.hits ?? -1, stars: (window as any).__tfB1.dizzyStars.hitStars as number, enc: (window as any).__tfB1.encounter.hitStars as number }));
  const s0 = await look();
  for (const id of ['qa_n1', 'qa_n2', 'qa_n3']) {
    const before = (await look()).boss;
    await net(page, id);
    await expect.poll(async () => (await look()).boss, { timeout: 60_000, intervals: [50] }).toBeGreaterThan(before);
  }
  await expect.poll(async () => (await look()).stars - s0.stars, { timeout: 10_000 }).toBe(3);
  const meshes = await page.evaluate(() => {
    let n = 0;
    for (const l of (window as any).__tfB1.layers()) l.traverse?.((o: any) => { if (o.name === 'b1DizzyHitStar') n++; });
    return n;
  });
  console.log('hit stars', JSON.stringify(await look()), 'meshes', meshes);
  expect((await look()).enc - s0.enc).toBe(3);
  expect(meshes).toBe(3);
  await page.waitForTimeout(400); // the last star has popped in
  const low = await page.evaluate(() => {
    const out: { hit: number[]; star: number[]; colours: string[] } = { hit: [], star: [], colours: [] };
    for (const l of (window as any).__tfB1.layers()) l.traverse?.((o: any) => {
      if (o.name === 'b1DizzyHitStar') { out.hit.push(o.scale.x); out.colours.push(o.material.color.getHexString()); }
      if (o.parent?.name === 'b1DizzyStars' && o.name !== 'b1DizzyHitStar') { out.star.push(o.scale.x); out.colours.push(o.material.color.getHexString()); }
    });
    return { ...out, stats: { ...(window as any).__tfB1.dizzyStars } };
  });
  console.log('low look', JSON.stringify(low));
  expect(low.stats.low).toBe(true);
  expect(low.stats.scale).toBeCloseTo(1.45, 2);
  for (const k of [...low.hit, ...low.star]) expect(k).toBeCloseTo(1.45, 1);
  expect(new Set(low.colours)).toEqual(new Set(['fff03a', 'ffbe2e']));
  await page.screenshot({ path: 'docs/shots/dizzy-stars-low-956x440.png' });
  await browser.close();
});
