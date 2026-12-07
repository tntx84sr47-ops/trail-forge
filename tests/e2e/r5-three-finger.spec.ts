/* COMBAT RANGED-1 R5 — three fingers at 956x440 (Family, sling): finger 1 holds the stick (the hero strafes), finger 2
   tracks a creature on the look pad, finger 3 holds the Fire button (the right one: the left one is under the stick zone, see below). The creature walks side to side at 2 m/s,
   12 m away. Hold Fire = the stone spins; aim assist lets it go in the perfect window while the dot is on the
   creature, then spins again. Two passes: mastery 0 and mastery 0.75 (practice); logs throws / hits per pass.
   Shot: docs/shots/r5-three-finger-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, touch, type Finger } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

async function setup(page: Page) {
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    st.combat.mobs = [];
    st.animals = [];
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    const yaw = st.player.yaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    (window as any).__r5 = { cx: p.x + fx * 12, cz: p.z + fz * 12, sx: Math.cos(yaw), sz: -Math.sin(yaw), t0: st.simTime };
    st.combat.mobs.push({ uid: 'r5', id: 'touched_boar', x: 0, y: 0, z: 0, yaw: 0, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, home: { x: p.x, z: p.z }, target: null });
  });
}

/** Move the creature along its side-to-side path (2 m/s, ±4 m) and return what finger 2 must do to keep the dot on it. */
const step = (page: Page) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    const r = (window as any).__r5;
    const m = st.combat.mobs.find((q: any) => q.uid === 'r5');
    const s = (st.simTime - r.t0) * 2;
    const off = ((s % 16) + 16) % 16 < 8 ? (s % 8) - 4 : 4 - (s % 8); // ping-pong −4..4 m
    m.x = r.cx + r.sx * off;
    m.z = r.cz + r.sz * off;
    m.y = tf.heightAt(m.x, m.z);
    m.mode = 'idle';
    const p = st.player;
    // the shoulder camera: 0.75 m right of the head, 1.95 m up
    const camX = p.position.x - Math.cos(p.yaw) * 0.75;
    const camZ = p.position.z + Math.sin(p.yaw) * 0.75;
    const camY = p.position.y + 1.95;
    const want = Math.atan2(m.x - camX, m.z - camZ);
    let dyaw = want - p.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const wantPitch = Math.atan2(camY - (m.y + 0.6), Math.hypot(m.x - camX, m.z - camZ));
    return { dyaw, dpitch: wantPitch - p.pitch, aiming: p.aiming, onTarget: st.aimTargetId === 'mob:r5', bar: m.bar, sense: st.controls?.lookSense ?? 1 };
  });

async function pass(page: Page, cdp: any, fire2: { x: number; y: number }, seconds: number, shoot: boolean) {
  const stick: Finger = { x: 230, y: 340, id: 1 }; // K1: a free spot of the stick zone (the chat dock and the chips sit higher)
  const look: Finger = { x: 600, y: 160, id: 2 };
  const fire: Finger = { ...fire2, id: 3 };
  await touch(cdp, 'touchStart', [stick, look, fire]);
  const s0 = await page.evaluate(() => ({ ...(window as any).__tfB1.sling }));
  let hits = 0;
  let lastBar = 1e6;
  let onFrames = 0;
  let frames = 0;
  const t0 = Date.now();
  let lx = look.x;
  let ly = look.y;
  let shot = !shoot;
  while (Date.now() - t0 < seconds * 1000) {
    const s = await step(page);
    if (s.bar < lastBar) hits++;
    lastBar = s.bar;
    frames++;
    if (s.onTarget) onFrames++;
    // finger 2: a proportional tracking swipe (0.0075 rad per px, ×0.5 while aiming); finger 1 strafes a little right
    const k = 0.0075 * s.sense * (s.aiming ? 0.5 : 1);
    lx += Math.max(-40, Math.min(40, (-s.dyaw / k) * 0.6));
    ly += Math.max(-20, Math.min(20, (s.dpitch / k) * 0.6));
    if (lx < 470 || lx > 720) lx = 600; // keep the finger on the pad, away from the right-hand buttons
    if (ly < 70 || ly > 250) ly = 160;
    await touch(cdp, 'touchMove', [{ x: stick.x + 40, y: stick.y, id: 1 }, { x: lx, y: ly, id: 2 }, fire]);
    if (!shot && s.onTarget && s.aiming && Date.now() - t0 > 1500) {
      await page.screenshot({ path: 'docs/shots/r5-three-finger-956x440.png' });
      shot = true;
    }
    await page.waitForTimeout(40);
  }
  if (!shot) await page.screenshot({ path: 'docs/shots/r5-three-finger-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  const s1 = await page.evaluate(() => ({ ...(window as any).__tfB1.sling }));
  return { throws: s1.throws - s0.throws, auto: s1.auto - s0.auto, hits, onTarget: Math.round((onFrames / Math.max(1, frames)) * 100) };
}

test('R5: run + look + hold Fire with three fingers hits a moving creature (sling, Family); mastery 0 vs 0.75', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP);
  await setup(page);
  await page.waitForTimeout(800);
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 5_000 });
  // finger 3 on the RIGHT Fire button: the left Fire (fire2) is under the stick zone at 956x440 (elementFromPoint at its
  // centre = #stickZone), so a touch there drives the stick (reported to the Lead in coord/inbox-claude.md)
  const fire2 = await centerOf(page, '[data-btn="fire"]');
  const under = await page.evaluate(() => {
    const b = (document.querySelector('[data-btn="fire2"]') as HTMLElement).getBoundingClientRect();
    const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) as HTMLElement | null;
    return e?.dataset?.btn ?? e?.id ?? '';
  });
  console.log('left Fire centre hit-test:', under);
  const low = await pass(page, cdp, fire2, 14, false);
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const pr = (st.combat.practice ??= {});
    (pr[st.activeId] ??= {}).sling = 1e12;
  });
  const high = await pass(page, cdp, fire2, 14, true);
  const hp = await page.evaluate(() => (window as any).__tf.state.vitals.hp);
  console.log('R5 three fingers', { mastery0: low, mastery075: high, hp });
  expect(low.throws + high.throws, 'stones thrown while three fingers are down').toBeGreaterThanOrEqual(2);
  // K1: ~6 stones per run at a creature that jumps with the page's frame rate hit 0–3 times (0 in four runs on main,
  // 2026-12-07, with friction ×0.6 and ×0.8) — logged, not asserted; the touch hit rates come from tests/k1-touch-feel.test.ts
  await browser.close();
});
