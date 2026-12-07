/* COMBAT RANGED-1 R3 — touch aim assist at 956x440 (Classic, blowpipe).
   1) friction: a slow look swipe sweeps the dot across a creature (from ~6° left to ~6° right); frames with look ×0.8 (K1; was ×0.6) are counted;
   2) run-and-shoot: a finger keeps Fire held with the dot on the creature: the blowpipe refires by itself at its reload
      cadence (more than one dart from one hold). Shot: docs/shots/r3-aim-assist-956x440.png (dot on the creature). */
import { test, expect } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('R3: friction near a target + hold Fire refires on target (touch)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  const put = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const p = st.player.position;
      const fx = Math.sin(st.player.yaw);
      const fz = Math.cos(st.player.yaw);
      // the shoulder camera sits 0.75 m right of the head: keep the creature on the ray, 12 m ahead
      const rx = -Math.cos(st.player.yaw) * 0.75;
      const rz = Math.sin(st.player.yaw) * 0.75;
      let m = st.combat.mobs.find((q: any) => q.uid === 'r3');
      if (!m) {
        m = { uid: 'r3', id: 'touched_boar', x: 0, y: 0, z: 0, yaw: 0, mode: 'idle', t: 0, bar: 9999, barMax: 9999, home: { x: p.x, z: p.z }, target: null };
        st.combat.mobs.push(m);
      }
      m.x = p.x + rx + fx * 12;
      m.z = p.z + rz + fz * 12;
      m.y = tf.heightAt(m.x, m.z);
      // pitch the camera so its ray meets the creature's chest (the AI keeps it on the ground; slopes differ)
      // aim.ts aimCamera: y = head (1.55) + 0.4 + sin(pitch) * 2.3 (boom); the ray then dips by the pitch over 14.3 m
      let pitch = st.player.pitch;
      for (let k = 0; k < 4; k++) pitch = Math.atan2(p.y + 1.95 + Math.sin(pitch) * 2.3 - (m.y + 0.6), 14.3);
      if (Math.abs(pitch - st.player.pitch) > 0.01) tf.command({ type: 'look', yaw: st.player.yaw, pitch });
      m.mode = 'idle';
      m.bar = 9999;
      return st.aimTargetId as string | null;
    });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.timeOfDay = 0.45;
    st.combat.mobs = [];
    st.animals = [];
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    if (!st.inventory.some((r: any) => r.id === 'dart_rifle')) st.inventory.push({ id: 'dart_rifle', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
    tf.command({ type: 'look', yaw: st.player.yaw, pitch: 0.06 });
  });
  await page.waitForTimeout(800);
  await put();
  // 1) friction: sweep the look slowly from the left of the creature to its right with a finger on the look pad
  const f0 = await page.evaluate(() => (window as any).__tfB1.sling.frictionFrames as number);
  const pad = { x: VP.width * 0.62, y: VP.height * 0.35 };
  await touch(cdp, 'touchStart', [{ ...pad, id: 3 }]);
  // turn ~6° left of the creature, then sweep slowly right across it to ~6° past it
  for (let i = 1; i <= 7; i++) {
    await touch(cdp, 'touchMove', [{ x: pad.x - i * 2, y: pad.y, id: 3 }]);
    await page.waitForTimeout(30);
  }
  for (let i = 1; i <= 14; i++) {
    await touch(cdp, 'touchMove', [{ x: pad.x - 14 + i * 2, y: pad.y, id: 3 }]);
    await page.waitForTimeout(60);
  }
  await touch(cdp, 'touchEnd', []);
  const f1 = await page.evaluate(() => (window as any).__tfB1.sling.frictionFrames as number);
  // 2) run-and-shoot: put the creature back on the dot and hold Fire
  let on: string | null = null;
  for (let i = 0; i < 20 && !on; i++) {
    on = await put();
    await page.waitForTimeout(100);
  }
  await page.screenshot({ path: 'docs/shots/r3-aim-assist-956x440.png' });
  const fire = await centerOf(page, '[data-btn="fire"]');
  const darts0 = await page.evaluate(() => (window as any).__tfB1.sling.auto as number);
  const shot0 = await page.evaluate(() => (window as any).__tfB1.shots.flown as number);
  await touch(cdp, 'touchStart', [{ ...fire, id: 7 }]);
  for (let i = 0; i < 50; i++) {
    await put();
    await page.waitForTimeout(100);
    const a = await page.evaluate(() => (window as any).__tfB1.sling.auto as number);
    if (a - darts0 >= 2) break;
  }
  await touch(cdp, 'touchEnd', []);
  const res = await page.evaluate(() => ({ auto: (window as any).__tfB1.sling.auto, flown: (window as any).__tfB1.shots.flown }));
  console.log('R3 assist', { frictionFrames: f1 - f0, onTarget: on, autoFires: res.auto - darts0, flown: res.flown - shot0 });
  expect(f1 - f0, 'look slowed near the creature').toBeGreaterThan(0);
  expect(on).toBeTruthy();
  expect(res.auto - darts0, 'darts refired by holding Fire').toBeGreaterThanOrEqual(2);
  await browser.close();
});
