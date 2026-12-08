/* S-13a1ddc — Family, real client 956x440: nets thrown at a dizzy Tinnik are counted, and the finish banner says so:
   "Calmed: Tinnik, keeper of the mud · hits while dizzy: 3" (RU too). Shot: docs/shots/dizzy-hits-956x440.png */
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

test('S-13a1ddc: hits while dizzy are counted on the finish banner', async () => {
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
    tf.command({ type: 'look', yaw: 0.15, pitch: -0.15 });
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
  const hits = () => page.evaluate(() => (window as any).__tf.state.combat.bosses.find((q: any) => q.uid === 'qa_dh')?.hits ?? -1);
  for (const [i, id] of ['qa_n1', 'qa_n2'].entries()) {
    await net(page, id);
    await page.waitForFunction((id) => !(window as any).__tf.state.projectiles.some((p: any) => p.id === id), id, { timeout: 60_000, polling: 50 });
    await page.waitForTimeout(200);
    console.log('net', i, 'boss hits', await hits(), 'bar', await page.evaluate(() => (window as any).__tf.state.combat.bosses[0].bar));
  }
  await page.evaluate(() => ((window as any).__tf.state.combat.bosses[0].bar = 1));
  await net(page, 'qa_n3');
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.finish.last as string), { timeout: 90_000 }).toMatch(/hits while dizzy: 3|кружилась голова: 3/);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 10_000 }).toMatch(/hits while dizzy: 3|кружилась голова: 3/);
  await page.screenshot({ path: 'docs/shots/dizzy-hits-956x440.png' });
  await browser.close();
});
