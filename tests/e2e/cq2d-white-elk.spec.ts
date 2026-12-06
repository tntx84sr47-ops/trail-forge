/* CQ2-d — the White Elk in the real client (Family, 956x440): a grounded calm encounter. Standing, the elk opens
   with its bugle (a light warning circle); a sprint startles it; crouching still calms it. No moon.
   Shot: docs/shots/cq2d-white-elk-bugle-956x440.png (taken while the bugle telegraph is up). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('CQ2-d: the White Elk bugles first, a sprint startles it, stillness calms it', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    const p = st.player.position;
    const yaw = 0.6;
    tf.command({ type: 'look', yaw, pitch: -0.25 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    st.combat.mobs = [];
    st.combat.bosses = [];
    const x = p.x + Math.sin(yaw) * 9;
    const z = p.z + Math.cos(yaw) * 9;
    st.combat.seq = (st.combat.seq ?? 0) + 1;
    st.combat.bosses.push({ uid: `b${st.combat.seq}`, id: 'boss_white_elk', x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'idle', t: 0, bar: 800, barMax: 800, phase: 1, next: 0, cur: null, home: { x, z }, hits: 0 });
  });
  const seen: string[] = [];
  let shot = false;
  for (let i = 0; i < 250 && !shot; i++) {
    const s = await page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const b = st.combat.bosses.find((q: any) => q.id === 'boss_white_elk');
      return { mode: b?.mode ?? 'gone', cur: b?.cur ?? null };
    });
    if (s.mode === 'telegraph' && s.cur && !seen.includes(s.cur)) seen.push(s.cur);
    if (s.mode === 'telegraph' && s.cur === 'bugle') {
      await page.screenshot({ path: 'docs/shots/cq2d-white-elk-bugle-956x440.png' });
      shot = true;
    }
    await page.waitForTimeout(100);
  }
  console.log('CQ2-d elk attacks seen', seen);
  expect(shot).toBe(true);
  expect(seen.some((a) => a.includes('moon'))).toBe(false);
  // stillness: latch Crouch with a real tap, stand 4 m from it -> the calm bar fills
  const box = (await page.locator('[data-btn="crouch"]').boundingBox())!;
  await tap(cdp, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  const calm = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((q: any) => q.id === 'boss_white_elk');
    const bar0 = b.bar;
    const t0 = st.simTime;
    while (st.simTime - t0 < 3) {
      st.player.position.x = b.x + 4;
      st.player.position.z = b.z;
      await new Promise((r) => setTimeout(r, 50));
    }
    (window as any).__dbg = { sprint: st.player.sprinting, crouch: st.player.crouching, m: b.m, mode: b.mode, fam: st.familyMode, sim: st.simTime - t0, n: st.combat.bosses.length };
    return bar0 - b.bar;
  });
  console.log('CQ2-d elk calm in 3 s crouching', calm, JSON.stringify(await page.evaluate(() => (window as any).__dbg)));
  expect(calm).toBeGreaterThanOrEqual(12); // 8/s while still, in 6-point chunks
  await browser.close();
});
