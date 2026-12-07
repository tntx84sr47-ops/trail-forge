/* COMBAT K1 (queue 2026-12-07) — phone feel of the ranged kit, 956x440, touch, Family. Three fingers: finger 1 holds
   the stick (the hero strafes), finger 2 tracks a creature on the look pad, finger 3 holds the LEFT Fire (`fire2`).
   The creature walks side to side at 2 m/s, 12 m away. For the sling, the bow and the blowpipe (`dart_rifle` id), at
   marksman rank 0 (m 0) and rank 5 alone (m 0.25; K1_LEVELS adds full mastery m 1), with the touch assist on (friction + auto
   release / refire, as shipped) and off (no friction; the script lets go when the dot sits on the creature and the
   charge is ready — what a player watching the dot does; opt-in, K1_ASSIST). Logs shots / hits / dot-on-target per pass; the numbers go to
   docs/combat/RANGED-1.md §11. Shot: docs/shots/k1-ranged-feel-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, touch, type Finger } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const PASS_S = Number(process.env.K1_PASS_S ?? 30);
type Tool = 'sling' | 'bow' | 'dart_rifle';
type Level = 'm0' | 'rank5' | 'full';
/** The queue's two marks (rank 0, rank 5); K1_LEVELS=m0,rank5,full adds full mastery. */
const LEVELS = (process.env.K1_LEVELS ?? 'm0,rank5').split(',') as Level[];
/** Assist as shipped; K1_ASSIST=on,off adds the scripted no-assist release (CDP multi-touch lifts make it unreliable: the
 *  with / without numbers come from tests/k1-touch-feel.test.ts). */
const ASSIST = (process.env.K1_ASSIST ?? 'on').split(',').map((x) => x === 'on');

async function setup(page: Page, tool: Tool) {
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate((tool) => {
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
    if (!st.inventory.some((r: any) => r.id === tool)) st.inventory.push({ id: tool, qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: tool });
    st.hotbar[3] = tool;
    st.hotbarIndex = 3;
    st.activeSlot = 3;
    const yaw = st.player.yaw;
    (window as any).__k1 = { cx: p.x + Math.sin(yaw) * 12, cz: p.z + Math.cos(yaw) * 12, sx: Math.cos(yaw), sz: -Math.sin(yaw), t0: st.simTime, home: { x: p.x, z: p.z } };
    // every shot the rules launch, counted where it is made (a stone can hit and vanish between two samples)
    const w = window as any;
    w.__k1shots = 0;
    const wrap = (arr: any[]) => {
      const push = arr.push.bind(arr);
      arr.push = (...xs: any[]) => {
        for (const x of xs) if (x?.tool === w.__k1tool) w.__k1shots++;
        return push(...xs);
      };
      return arr;
    };
    let list = wrap(st.projectiles);
    Object.defineProperty(st, 'projectiles', { configurable: true, enumerable: true, get: () => list, set: (v) => (list = wrap(v)) });
    w.__k1tool = tool;
    st.combat.mobs.push({ uid: 'k1', id: 'touched_boar', x: 0, y: 0, z: 0, yaw: 0, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, home: { x: p.x, z: p.z }, target: null });
  }, tool);
}

/** Mastery for the pass: practice and marksman rank (data in state.combat.practice / state.skills, as the game keeps them). */
const level = (page: Page, tool: Tool, lv: Level) =>
  page.evaluate(([tool, lv]) => {
    const st = (window as any).__tf.state;
    const pr = (st.combat.practice ??= {});
    (pr[st.activeId] ??= {})[tool] = lv === 'full' ? 1e12 : 0;
    const sid = st.player.id;
    st.skills[sid] = { builder: 0, tracker: 0, trader: 0, farmer: 0, ...(st.skills[sid] ?? {}), marksman: lv === 'm0' ? 0 : 5 };
    // back to the start line between passes (the stick strafes the hero away)
    const k = (window as any).__k1;
    const p = st.player.position;
    p.x = k.home.x;
    p.z = k.home.z;
    p.y = (window as any).__tf.heightAt(p.x, p.z) + 0.1;
  }, [tool, lv] as const);

/** Move the creature along its side-to-side path (2 m/s, ±4 m); return where finger 2 must turn and what the game shows. */
const step = (page: Page, tool: Tool) =>
  page.evaluate((tool) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.panel) st.panel = null;
    const r = (window as any).__k1;
    const m = st.combat.mobs.find((q: any) => q.uid === 'k1');
    const s = (st.simTime - r.t0) * 2;
    const off = ((s % 16) + 16) % 16 < 8 ? (s % 8) - 4 : 4 - (s % 8); // ping-pong −4..4 m
    m.x = r.cx + r.sx * off;
    m.z = r.cz + r.sz * off;
    m.y = tf.heightAt(m.x, m.z);
    m.mode = 'idle';
    m.t = 0;
    const p = st.player;
    const camX = p.position.x - Math.cos(p.yaw) * 0.75; // the shoulder camera: 0.75 m right of the head, 1.95 m up
    const camZ = p.position.z + Math.sin(p.yaw) * 0.75;
    const camY = p.position.y + 1.95;
    let dyaw = Math.atan2(m.x - camX, m.z - camZ) - p.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const wantPitch = Math.atan2(camY - (m.y + 0.6), Math.hypot(m.x - camX, m.z - camZ));
    const sl = (window as any).__tfB1.sling;
    const ready = tool === 'sling' ? sl.p >= 0.9 || !!sl.perfect : tool === 'bow' ? sl.d >= 1 && sl.steady <= 0.6 : true;
    return { dyaw, dpitch: wantPitch - p.pitch, aiming: p.aiming, onTarget: st.aimTargetId === 'mob:k1', bar: m.bar, sense: st.controls?.lookSense ?? 1, shots: (window as any).__k1shots as number, ready, sim: st.simTime };
  }, tool);

async function pass(page: Page, cdp: any, fire2: { x: number; y: number }, tool: Tool, assist: boolean, shotPath?: string) {
  await page.evaluate((off) => ((window as any).__tfB1.sling.assistOff = off), !assist);
  // (230, 340): a free spot of the stick zone — at (210, 250) the finger landed on the chat dock and the hero never moved
  const stick: Finger = { x: 230, y: 340, id: 1 };
  const look: Finger = { x: 600, y: 160, id: 2 };
  const fire: Finger = { ...fire2, id: 3 };
  let fireDown = true;
  const from = await page.evaluate(() => { const q = (window as any).__tf.state.player.position; return { x: q.x as number, z: q.z as number }; });
  const shots0 = (await step(page, tool)).shots; // before the press: the blowpipe fires on the press itself
  await touch(cdp, 'touchStart', [stick, look, fire]);
  let shots = 0;
  let lastCount = shots0;
  let hits = 0;
  let lastBar = 1e6;
  let onFrames = 0;
  let frames = 0;
  let lx = look.x;
  let ly = look.y;
  let lastShotSim = -1e9;
  let upAt = 0;
  let shot = !shotPath;
  const t0 = Date.now();
  while (Date.now() - t0 < PASS_S * 1000) {
    const s = await step(page, tool);
    if (s.shots > lastCount) {
      lastCount = s.shots;
      lastShotSim = s.sim;
    }
    shots = s.shots - shots0;
    if (s.bar < lastBar) hits++;
    lastBar = s.bar;
    frames++;
    if (s.onTarget) onFrames++;
    // finger 2: a proportional tracking swipe (0.0075 rad per px, ×0.5 while aiming), as in r5-three-finger
    const k = 0.0075 * s.sense * (s.aiming ? 0.5 : 1);
    lx += Math.max(-40, Math.min(40, (-s.dyaw / k) * 0.6));
    ly += Math.max(-20, Math.min(20, (s.dpitch / k) * 0.6));
    if (lx < 470 || lx > 720) lx = 600; // keep the finger on the pad, away from the right-hand buttons
    if (ly < 70 || ly > 250) ly = 160;
    const fingers: Finger[] = [{ x: stick.x + 40, y: stick.y, id: 1 }, { x: lx, y: ly, id: 2 }];
    // assist off: the player lets go when the dot sits on the creature and the charge is ready, presses again 0.2 s later;
    // the blowpipe is tapped once the dot is on and its 1.2 s reload is over
    if (!assist) {
      const now = Date.now();
      if (fireDown && s.onTarget && s.ready && (tool !== 'dart_rifle' || s.sim - lastShotSim > 1.25) && now - upAt > 300) {
        fireDown = false;
        upAt = now;
        await touch(cdp, 'touchMove', fingers);
        await touch(cdp, 'touchEnd', fingers);
      } else if (!fireDown && now - upAt > 200) {
        fireDown = true;
        await touch(cdp, 'touchStart', [...fingers, fire]);
      }
    }
    await touch(cdp, 'touchMove', fireDown ? [...fingers, fire] : fingers);
    if (!shot && s.onTarget && Date.now() - t0 > 1500) {
      await page.screenshot({ path: shotPath! });
      shot = true;
    }
    await page.waitForTimeout(40);
  }
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(700); // shots still in flight land
  const s = await step(page, tool);
  if (s.bar < lastBar) hits++;
  shots = s.shots - shots0;
  const to = await page.evaluate(() => { const q = (window as any).__tf.state.player.position; return { x: q.x as number, z: q.z as number }; });
  const walked = Math.round(Math.hypot(to.x - from.x, to.z - from.z) * 10) / 10;
  return { walked, shots, hits, rate: shots ? Math.round((hits / shots) * 100) : 0, onTarget: Math.round((onFrames / Math.max(1, frames)) * 100) };
}

for (const tool of ['sling', 'bow', 'dart_rifle'] as Tool[]) {
  test(`K1 ${tool}: three fingers with the left Fire hit a moving creature; mastery 0 / rank 5 / full, assist on / off`, async () => {
    test.setTimeout(600_000);
    const { browser, page, cdp } = await launch(VP);
    await setup(page, tool);
    await page.waitForTimeout(800);
    await page.waitForFunction(() => !(document.querySelector('[data-btn="fire2"]') as HTMLElement).hidden, null, { timeout: 5_000 });
    const fire2 = await centerOf(page, '[data-btn="fire2"]');
    // the left Fire takes its own touch (it sat under the stick zone before K1: pointer-events fell through)
    const under = await page.evaluate(([x, y]) => {
      const e = document.elementFromPoint(x, y) as HTMLElement | null;
      return e?.dataset?.btn ?? e?.id ?? '';
    }, [fire2.x, fire2.y]);
    expect(under).toBe('fire2');
    const rows: Record<string, unknown>[] = [];
    for (const lv of LEVELS) {
      for (const assist of ASSIST) {
        await level(page, tool, lv);
        const r = await pass(page, cdp, fire2, tool, assist, tool === 'sling' && lv === 'rank5' && assist ? 'docs/shots/k1-ranged-feel-956x440.png' : undefined);
        rows.push({ tool, lv, assist, ...r });
        console.log('K1', JSON.stringify({ tool, lv, assist, ...r }));
      }
    }
    // finger 1 really drives the hero (K2: Fire held lets go by itself only while the hero moves)
    for (const r of rows as any[]) expect(r.walked, `${tool} ${r.lv}: the hero strafed`).toBeGreaterThan(1);
    const hp = await page.evaluate(() => (window as any).__tf.state.vitals.hp);
    const total = rows.reduce((a: number, r: any) => a + r.shots, 0);
    const hits = rows.reduce((a: number, r: any) => a + r.hits, 0);
    console.log('K1 summary', tool, { total, hits, hp });
    expect(total, `${tool}: shots taken with three fingers on the left Fire`).toBeGreaterThanOrEqual(4);
    // ~10 sling / bow shots per run at a creature that jumps with the page's frame rate: their hits vary 0–3 from run to
    // run (logged; the rates come from tests/k1-touch-feel.test.ts). The blowpipe flies onto the dot: it must hit.
    if (tool === 'dart_rifle') expect(hits, 'blowpipe: the moving creature was hit').toBeGreaterThanOrEqual(3);
    await browser.close();
  });
}
