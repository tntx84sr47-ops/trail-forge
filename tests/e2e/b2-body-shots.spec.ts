/* C-B2c — in the real client (956x440): in Hardcore an arrow that hits a boar stays stuck in its body (shotStats.body),
   moves with it and falls off onto the ground after a few seconds with a quiet existing thud (S-eb13f78); in Family the same shot leaves the boar clean.
   Shot: docs/shots/cb2c-body-shot-956x440.png (Hardcore). */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

async function shootBoar(page: Page, family: boolean, tag: string) {
  await page.evaluate(([family, tag]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = family;
    st.parental.hardcoreUnlocked = !family;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
    const p = st.player.position;
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    // a boar 4 m ahead, right of the hero (the camera sits behind her), facing the camera; the arrow crosses the view
    // from left to right (side-on, so the shaft reads) and hits its shoulder
    const view = 0.6;
    const a = view + 0.5;
    const x = p.x + Math.sin(a) * 4;
    const z = p.z + Math.cos(a) * 4;
    st.combat.mobs.push({ uid: `cb2c_${tag}`, id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: view + Math.PI, mode: 'idle', t: 0, bar: 400, barMax: 400, home: { x, z }, target: null });
    const dir = view + Math.PI / 2; // screen right
    const sx = x - Math.sin(dir) * 7;
    const sz = z - Math.cos(dir) * 7;
    st.projectiles.push({ id: `cb2c_arrow_${tag}`, kind: 'dart', tool: 'bow', x: sx, y: tf.heightAt(sx, sz) + 0.7, z: sz, vx: Math.sin(dir) * 18, vy: 1.2, vz: Math.cos(dir) * 18, life: 2 });
  }, [family, tag] as const);
}

test('C-B2c: an arrow sticks in a boar in Hardcore, never in Family', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.2 });
    const jac = st.companions.jacqueline;
    Object.assign(jac, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
  });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  await page.waitForTimeout(800);
  const body = () => page.evaluate(() => (window as any).__tfB1.shots.body as number);
  // Family first: the boar stays clean
  const f0 = await body();
  await shootBoar(page, true, 'fam');
  await page.waitForFunction(() => !(window as any).__tf.state.projectiles.some((p: any) => p.id === 'cb2c_arrow_fam'), null, { timeout: 60_000, polling: 30 });
  await page.waitForTimeout(400);
  expect(await body()).toBe(f0);
  expect(await page.evaluate(() => (window as any).__tfB1.shots.flown as number)).toBeGreaterThanOrEqual(1); // the Family arrow was drawn, it just did not stick
  // Hardcore: the arrow stays in the boar
  await shootBoar(page, false, 'hc');
  await page.waitForFunction((n) => ((window as any).__tfB1.shots.body as number) > n, f0, { timeout: 60_000, polling: 30 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/cb2c-body-shot-956x440.png' });
  const s = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const b = st.combat.mobs.find((m: any) => m.uid === 'cb2c_hc');
    return { stats: (window as any).__tfB1.shots, boar: b ? [b.mode, b.x, b.z] : null };
  });
  console.log('C-B2c', JSON.stringify(s));
  expect(s.stats.last.where).toBe('body');
  // S-eb13f78: after BODY_SEC (5 s) the shaft falls off onto the ground with one quiet existing thud (step-grass)
  const fell0 = s.stats.fell as number;
  const th0 = s.stats.thuds as number;
  await page.waitForFunction((n) => ((window as any).__tfB1.shots.fell as number) > n, fell0, { timeout: 90_000, polling: 50 }); // 5 s of game time (headless frames run slow)
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => (window as any).__tfB1.shots);
  console.log('S-eb13f78', JSON.stringify(after));
  expect(after.thuds, 'the fall played the thud').toBeGreaterThan(th0);
  await browser.close();
});
