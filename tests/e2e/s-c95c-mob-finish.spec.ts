/* S-c95c690 — Family: a big creature (touched boar) that is calmed finishes like a boss, real client 956x440: the top
   banner "Calmed: Touched boar", a stars + fireflies burst, then it sinks away (fade + end bursts) before the shared
   removal at 6 s — never a pop. Shot: docs/shots/mob-finish-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-c95c690: a calmed boar gets the finish banner, stars and a sink-away', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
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
    tf.command({ type: 'look', yaw: 0, pitch: -0.2 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    const x = p.x + 0.8, z = p.z + 5;
    st.combat.mobs.push({ uid: 'qa_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: Math.PI / 2, mode: 'calmed', t: 0, bar: 0, barMax: 90, home: { x, z }, target: null });
  });
  const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.mobFinish, left: (window as any).__tf.state.combat.mobs.some((m: any) => m.uid === 'qa_boar') }));
  await expect.poll(async () => (await stats()).banners, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  const s0 = await stats();
  expect(s0.last).toMatch(/Calmed: Touched boar|Успокоили: Тронутый кабан/);
  expect(s0.bursts).toBeGreaterThanOrEqual(1);
  // S-a43e2ca: the Calmed line carries the full amber calm ring, as a boss's does
  const ring = await page.evaluate(() => {
    const a = document.querySelector('#b1DungeonBanner .b1-banner-arc') as HTMLElement | null;
    return { stat: (window as any).__tfB1.banner.arc as number, shown: !!a, w: a ? a.getBoundingClientRect().width : 0 };
  });
  console.log('calmed ring', JSON.stringify(ring));
  expect(ring.shown).toBe(true);
  expect(ring.stat).toBe(1);
  expect(ring.w).toBeGreaterThan(10);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/mob-finish-956x440.png' });
  await expect.poll(async () => (await stats()).bursts, { timeout: 120_000 }).toBeGreaterThanOrEqual(3);
  const s1 = await stats();
  expect(s1.fading).toBeGreaterThan(0);
  await expect.poll(async () => (await stats()).left, { timeout: 60_000 }).toBe(false);
  await browser.close();
});
