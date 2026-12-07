/**
 * COMBAT K1 (queue 2026-12-07) — touch hit rate of the ranged kit, headless, in the real game (createGame + commands +
 * tick). It replays the phone loop of client/src/combat/sling-charge.ts with the same pure pieces: slingInput (hold Fire
 * = spin / draw, lift = let go), aimFriction (look ×0.6 near a target), autoRelease / canRecharge / autoRefire (Fire kept
 * held). The e2e tests/e2e/k1-ranged-feel.spec.ts drives the real client with three fingers; its counts are too few per
 * pass for a rate, so the rates come from here.
 *
 * The thumb (an assumption, written down so the numbers can be redone): it sees where the creature is 0.12 s late, turns GAIN (15 %)
 * of the remaining angle per 1/30 s frame (yaw and pitch), shakes by a seeded ±0.12° per frame, and does not know
 * about friction (the look just moves less while it is on). Finger 1 strafes the hero at a slow walk (stick 0.3).
 * The creature walks side to side at 2 m/s (±4 m), 12 m away. Family (stones / blunt arrows / darts calm, nobody hurt).
 * Assist off: no friction; the player lifts Fire when the dot sits on the creature and the charge is ready (sling spin
 * ≥ 0.9, bow drawn and steady ≤ 0.6, blowpipe reloaded), and presses again 0.2 s later.
 * K2: touch releases carry the lead mark (aim-lead.ts) and the auto release waits for the dot to settle (SETTLE_S); the
 * hero strafes, so "only while moving" holds (`noLead` measures without the mark).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameState } from '../shared/types.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import { aimFriction, autoRefire, autoRelease, canRecharge } from '../shared/combat/aim-assist.ts';
import { rangedGate, rangedHeld } from '../shared/combat/ranged.ts';
import { spinCharge } from '../shared/combat/sling-spin.ts';
import { drawFrac, steadiness } from '../shared/combat/bow-draw.ts';
import { masteryOf } from '../shared/combat/sling-spin.ts';
import { slingInput } from '../client/src/combat/sling-input.ts';

export type K1Tool = 'sling' | 'bow' | 'dart_rifle';
export interface K1Row {
  tool: K1Tool;
  rank: number;
  assist: boolean;
  shots: number;
  hits: number;
  rate: number;
  onTarget: number;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Share of the seen angle the thumb turns per 1/30 s frame (0.15: settles in about 0.2 s; 0.35 with the 0.12 s lag oscillates). */
const GAIN = Number(process.env.K1_GAIN ?? 0.15);

const ready = (st: GameState, tool: K1Tool) => {
  const t = rangedHeld(st);
  if (tool === 'sling') return t >= 0 && spinCharge(t) >= 0.9;
  if (tool === 'bow') {
    const m = masteryOf(st, st.activeId, 'bow');
    return t >= 0 && drawFrac(t, m) >= 1 && steadiness(t, m) <= 0.6;
  }
  return rangedGate(st, tool).reload >= 1;
};

/** One run: `seconds` of the three-finger loop. */
export function k1Run(tool: K1Tool, rank: number, assist: boolean, seconds = 60, seed = 1, opt: { practice?: number; delay?: number; shake?: number; speed?: number; noLead?: boolean } = {}): K1Row {
  const g = createGame({ seed: 41 });
  const st = g.state;
  st.familyMode = true;
  st.timeOfDay = 0.45;
  st.animals = [];
  const c = ensureCombat(st);
  c.mobs = [];
  st.pet.task = 'idle';
  Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: st.player.position.x - 60, z: st.player.position.z - 60 });
  if (!st.inventory.some((r) => r.id === tool)) st.inventory.push({ id: tool as never, qty: 1 });
  st.hotbar[3] = tool as never;
  st.hotbarIndex = 3;
  st.activeSlot = 3;
  const sid = st.player.id;
  st.skills[sid] = { ...(st.skills[sid] ?? { builder: 0, tracker: 0, trader: 0, farmer: 0 }), marksman: rank };
  const p = st.player.position;
  const yaw0 = st.player.yaw;
  const cx = p.x + Math.sin(yaw0) * 12;
  const cz = p.z + Math.cos(yaw0) * 12;
  const sx = Math.cos(yaw0);
  const sz = -Math.sin(yaw0);
  c.mobs.push({ uid: 'k1', id: 'touched_boar', x: cx, y: g.heightAt(cx, cz), z: cz, yaw: 0, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, home: { x: p.x, z: p.z }, target: null } as never);
  const m = c.mobs[0]!;
  const R = rng(seed);
  const dt = 1 / 30;
  const DELAY = opt.delay ?? 4; // frames: the thumb reacts to what it saw 0.12 s ago
  if (opt.practice) {
    const cc = c as typeof c & { practice?: Record<string, Record<string, number>> };
    ((cc.practice ??= {})[st.activeId] ??= {})[tool] = opt.practice;
  }
  const seen: { dyaw: number; dpitch: number }[] = [];
  let held = true;
  let prev = false;
  let prevRaw = false;
  let autoCd = 0;
  let onFor = 0;
  const fire = { type: 'fire', ...(opt.noLead ? {} : { lead: 1 }) };
  let upAt = -1e9;
  let shots = 0;
  let hits = 0;
  let on = 0;
  let frames = 0;
  let lastBar = m.bar;
  const n0 = st.projectiles.length;
  void n0;
  const counted = new Set<string>();
  const send = (cmd: { type: string; [k: string]: unknown }) => g.command(cmd as never);
  // the blowpipe fires on the Fire press itself (hud pointerdown), like a tap
  if (tool === 'dart_rifle') send({ type: 'fire' });
  for (let f = 0; f < seconds * 30; f++) {
    const time = f * dt;
    const s = time * (opt.speed ?? 2);
    const off = ((s % 16) + 16) % 16 < 8 ? (s % 8) - 4 : 4 - (s % 8);
    m.x = cx + sx * off;
    m.z = cz + sz * off;
    m.y = g.heightAt(m.x, m.z);
    m.mode = 'idle';
    m.t = 0;
    const pl = st.player;
    const camX = pl.position.x - Math.cos(pl.yaw) * 0.75;
    const camZ = pl.position.z + Math.sin(pl.yaw) * 0.75;
    const camY = pl.position.y + 1.95;
    let dyaw = Math.atan2(m.x - camX, m.z - camZ) - pl.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const dpitch = Math.atan2(camY - (m.y + 0.6), Math.hypot(m.x - camX, m.z - camZ)) - pl.pitch;
    seen.push({ dyaw, dpitch });
    const view = seen[Math.max(0, seen.length - 1 - DELAY)]!;
    // the thumb: 35 % of the angle it saw, plus a small shake; friction scales what the finger does
    const fr = assist ? aimFriction(st, 'touch') : 1;
    const shake = () => (R() * 2 - 1) * (opt.shake ?? 0.0021);
    send({ type: 'look', yaw: pl.yaw + (view.dyaw * GAIN + shake()) * fr, pitch: pl.pitch + (view.dpitch * GAIN + shake()) * fr });
    send({ type: 'move', x: 0.3, z: 0 });
    // finger 3 (the client loop of sling-charge.ts)
    const charge = tool !== 'dart_rifle';
    if (!assist) {
      if (held && st.aimTargetId === 'mob:k1' && ready(st, tool) && time - upAt > 0.3) {
        held = false;
        upAt = time;
      } else if (!held && time - upAt > 0.2) {
        held = true;
        if (!charge) send({ type: 'fire' }); // a new press = a blowpipe shot
      }
    }
    onFor = st.aimTargetId ? onFor + dt : 0;
    const cmds = slingInput(prev, held, charge, st.player.aiming, !!st.panel);
    for (const cmd of cmds) send(cmd.type === 'fire' ? fire : cmd);
    autoCd = Math.max(0, autoCd - dt);
    if (assist && held && prevRaw && !cmds.length && autoCd <= 0 && !st.panel) {
      const auto = charge && st.player.aiming && autoRelease(st, onFor) ? [fire, { type: 'aim', on: false }]
        : charge && canRecharge(st) ? [{ type: 'aim', on: true }]
        : !charge && autoRefire(st) ? [{ type: 'fire' }] : [];
      for (const cmd of auto) send(cmd);
      if (auto.length) autoCd = 0.15;
    }
    prev = held && charge;
    prevRaw = held;
    g.tick(dt);
    for (const pr of st.projectiles) if (pr.tool === tool && !counted.has(pr.id)) {
      counted.add(pr.id);
      shots++;
    }
    if (m.bar < lastBar) hits++;
    lastBar = m.bar;
    frames++;
    if (st.aimTargetId === 'mob:k1') on++;
  }
  for (let k = 0; k < 30; k++) {
    g.tick(dt);
    if (m.bar < lastBar) hits++;
    lastBar = m.bar;
  }
  return { tool, rank, assist, shots, hits, rate: shots ? Math.round((hits / shots) * 100) : 0, onTarget: Math.round((on / Math.max(1, frames)) * 100) };
}

/** Mean over 3 thumb seeds (the shake), rates in % of shots. */
function k1Mean(tool: K1Tool, rank: number, assist: boolean, speed = 2, noLead = false): K1Row {
  const rs = [1, 2, 3].map((seed) => k1Run(tool, rank, assist, 60, seed, { speed, noLead }));
  const shots = rs.reduce((a, r) => a + r.shots, 0);
  const hits = rs.reduce((a, r) => a + r.hits, 0);
  return { tool, rank, assist, shots, hits, rate: Math.round((hits / Math.max(1, shots)) * 100), onTarget: Math.round(rs.reduce((a, r) => a + r.onTarget, 0) / rs.length) };
}

describe('K1 touch hit rate of the ranged kit (thumb model, real game)', () => {
  const TOOLS: K1Tool[] = ['sling', 'bow', 'dart_rifle'];
  it('a creature walking at 2 m/s, 12 m: every tool hits at rank 0 at least 25 % of shots (the K1 floor); logs the table', () => {
    const rows: K1Row[] = [];
    for (const tool of TOOLS) for (const rank of [0, 5]) for (const assist of [true, false]) rows.push(k1Mean(tool, rank, assist));
    for (const r of rows) console.log('K1 moving', JSON.stringify(r));
    for (const r of rows) expect(r.shots, `${r.tool} rank ${r.rank} assist ${r.assist}: shots`).toBeGreaterThan(20);
    for (const r of rows.filter((x) => x.rank === 0 && x.assist)) expect(r.rate, `${r.tool} rank 0`).toBeGreaterThanOrEqual(25);
    // the blowpipe flies onto the dot: a tracked creature is hit nearly always
    for (const r of rows.filter((x) => x.tool === 'dart_rifle')) expect(r.rate).toBeGreaterThanOrEqual(80);
  }, 300_000);

  it('a creature standing 12 m away is hit nearly always with the assist (≥ 90 %), sling and bow, rank 0', () => {
    for (const tool of ['sling', 'bow'] as K1Tool[]) {
      const r = k1Mean(tool, 0, true, 0);
      console.log('K1 still', JSON.stringify(r));
      expect(r.rate).toBeGreaterThanOrEqual(90);
    }
  }, 300_000);

  it('friction x0.8 (K1) costs a walking creature fewer hits than the old x0.6, and a standing one none', async () => {
    const A = (await import('../data/ranged.json')).default.aimAssist.touch as { slow: number };
    const keep = A.slow;
    try {
      const at = (slow: number, speed: number) => {
        A.slow = slow;
        return ['sling', 'bow'].reduce((n, t) => n + k1Mean(t as K1Tool, 0, true, speed).hits, 0);
      };
      const moving = { old: at(0.6, 2), now: at(0.8, 2) };
      const still = { old: at(0.6, 0), now: at(0.8, 0) };
      console.log('K1 friction', { moving, still });
      expect(moving.now).toBeGreaterThan(moving.old);
      expect(still.now).toBeGreaterThanOrEqual(still.old);
    } finally {
      A.slow = keep;
    }
  }, 300_000);

describe('K2 lead on a walking creature (touch)', () => {
  it('the lead (≤ 1.5°) adds hits for the sling and the bow; the bow at rank 5 reaches the K1 mark of 70 %', () => {
    const rows = (['sling', 'bow'] as K1Tool[]).flatMap((tool) => [0, 5].map((rank) => ({ tool, rank, led: k1Mean(tool, rank, true), plain: k1Mean(tool, rank, true, 2, true) })));
    for (const r of rows) console.log('K2 lead', r.tool, 'rank', r.rank, 'no lead', r.plain.rate, '% → lead', r.led.rate, '%');
    for (const r of rows) expect(r.led.hits, `${r.tool} rank ${r.rank}`).toBeGreaterThan(r.plain.hits);
    expect(rows.find((r) => r.tool === 'bow' && r.rank === 5)!.led.rate).toBeGreaterThanOrEqual(70);
  }, 300_000);
});
});
