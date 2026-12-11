/* S-bc7fcfe — real client 956x440, Family: walking into Tinnik's fight shows the small boss ring on the HUD (left of the
   minimap), amber with the calm share — also with the camera turned away from him; a window hides it;
   walking away (the fight music ends) removes it. Shot: docs/shots/boss-ring-956x440.png */
import { test, expect } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = { x: 255, z: -195 }; // Tinnik's arena (data/arenas.json)

test('S-bc7fcfe: the boss ring on the HUD for the whole fight', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(([x, z]) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9 };
    localStorage.removeItem('tf.b1.ringTapped');
    const p = st.player.position;
    p.x = x - 12; p.z = z; p.y = tf.heightAt(p.x, p.z) + 0.1;
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  const ring = () => page.evaluate(() => {
    const el = document.getElementById('tfBossRing');
    const r = el?.getBoundingClientRect();
    return { ...(window as any).__tfB1.bossRing, vis: !!el && el.style.display !== 'none', txt: el?.textContent ?? '', box: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width)] : null };
  });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.bar = Math.round(b.barMax * 0.4); // 60 % calmed
    const p = st.player.position;
    p.x = b.x - 14; p.z = b.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: -Math.PI / 2, pitch: -0.2 }); // facing away from him
  });
  await expect.poll(async () => (await ring()).vis, { timeout: 15_000 }).toBe(true);
  await page.waitForTimeout(600);
  const r = await ring();
  console.log('ring', JSON.stringify(r));
  expect(r.color).toBe('#ffc35a');
  expect(r.f).toBeGreaterThan(0.5);
  expect(r.txt).toMatch(/^[TТ]$/);
  const map = await page.evaluate(() => { const q = document.getElementById('minimapWrap')!.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top)]; });
  expect(r.box![0] + r.box![2]).toBeLessThanOrEqual(map[0]); // beside the minimap, not on it
  expect(Math.abs(r.box![1] - map[1])).toBeLessThan(12);
  await page.screenshot({ path: 'docs/shots/boss-ring-956x440.png' });
  // S-53cbdc9: he is behind the camera → the ring pulsed to teach the tap
  expect(r.pulses).toBeGreaterThanOrEqual(1);
  // S-425f99b: a real tap on the ring turns the camera to him
  const yaw0 = await page.evaluate(() => (window as any).__tf.state.player.yaw as number);
  await tap(cdp, await centerOf(page, '#tfBossRing'));
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.bossRing.turns as number), { timeout: 5_000 }).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(1200);
  const face = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = st.player.position;
    return { yaw: st.player.yaw as number, to: Math.atan2(b.x - p.x, b.z - p.z), panel: st.panel ?? null };
  });
  console.log('turn', JSON.stringify({ yaw0, ...face }));
  expect(Math.cos(face.yaw - face.to)).toBeGreaterThan(0.97); // within ~14°: facing him now
  expect(Math.cos(yaw0 - face.to)).toBeLessThan(0); // it was a real turn (he was behind)
  await page.screenshot({ path: 'docs/shots/boss-ring-turned-956x440.png' });
  expect(await page.evaluate(() => localStorage.getItem('tf.b1.ringTapped'))).toBe('1');
  // S-53cbdc9: turning away again after the tap (and after the 20 s gap would not matter) — no more pulses for this person
  const p1 = await page.evaluate(() => (window as any).__tfB1.bossRing.pulses as number);
  await page.evaluate(() => (window as any).__tf.command({ type: 'look', yaw: -Math.PI / 2, pitch: -0.2 }));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__tfB1.bossRing.pulses as number)).toBe(p1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await expect.poll(async () => (await ring()).vis, { timeout: 5_000 }).toBe(false);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await expect.poll(async () => (await ring()).vis, { timeout: 5_000 }).toBe(true);
  await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; p.x -= 90; p.y = tf.heightAt(p.x, p.z) + 0.1; });
  await expect.poll(async () => (await ring()).vis, { timeout: 15_000 }).toBe(false);
  await browser.close();
});
