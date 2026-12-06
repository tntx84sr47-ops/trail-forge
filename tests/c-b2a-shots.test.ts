// C-B2a: tree trunks stop shots (rules) and the client keeps darts / arrows stuck in wood and ground (shot-model.ts).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameEvent, Projectile } from '../shared/types.ts';
import { trunkHit, TRUNK_R } from '../shared/combat/ballistics.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import { ShotModel, shotKind, STUCK_SEC, MAX_STUCK, EXTRAPOLATE_MAX, type ShotLike } from '../client/src/combat/shot-model.ts';
import { flight, ballisticOf } from '../shared/combat/ballistics.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
import type { Json } from '../shared/index.ts';

const flat = () => 0;
const tree = (x: number, z: number, hp = 5) => ({ id: `t${x}_${z}`, kind: 'tree', x, y: 0, z, hp, maxHp: 5, respawn: 0 }) as never;

describe('C-B2a rules: trunks stop shots', () => {
  it('a dart crossing a trunk inside one tick stops on the bark (fx stick); a stone knocks; a net snags', () => {
    const st = { resources: [tree(5, 0)] };
    for (const [extra, name] of [[{}, 'stick'], [{ sling: 1 }, 'knock'], [{ kind: 'net' }, 'snag']] as const) {
      // 30 m/s along +x, one 50 ms step from x = 4.0 to 5.5: passes straight through the trunk centre line
      const pr = { id: 'p', kind: 'dart', x: 5.5, y: 1.2, z: 0.1, vx: 30, vy: 0, vz: 0, life: 2, ...extra } as Projectile;
      const ev: GameEvent[] = [];
      expect(trunkHit(st, pr, 0.05, flat, ev)).toBe(true);
      expect(pr.x).toBeCloseTo(5 - Math.sqrt(TRUNK_R ** 2 - 0.01), 3);
      expect(ev).toEqual([{ type: 'fx', name, x: pr.x, y: 1.2, z: 0.1 }]);
    }
  });

  it('misses: beside the trunk, above the crown, felled tree, not a tree', () => {
    const ev: GameEvent[] = [];
    const shot = (y: number, z: number) => ({ id: 'p', kind: 'dart', x: 5.5, y, z, vx: 30, vy: 0, vz: 0, life: 2 }) as Projectile;
    expect(trunkHit({ resources: [tree(5, 0)] }, shot(1, 0.5), 0.05, flat, ev)).toBe(false);
    expect(trunkHit({ resources: [tree(5, 0)] }, shot(7, 0), 0.05, flat, ev)).toBe(false);
    expect(trunkHit({ resources: [tree(5, 0, 0)] }, shot(1, 0), 0.05, flat, ev)).toBe(false);
    expect(trunkHit({ resources: [{ ...(tree(5, 0) as object), kind: 'stone' } as never] }, shot(1, 0), 0.05, flat, ev)).toBe(false);
    expect(ev).toEqual([]);
  });

  it('in the game: a dart fired at a creature behind a tree hits the tree, not the creature', () => {
    const g = createGame({ seed: 4 });
    g.command({ type: 'setFamily', on: true });
    const st = g.state;
    const p = st.player.position;
    st.resources = [tree(p.x + 6, p.z)];
    st.resources[0]!.y = g.heightAt(p.x + 6, p.z);
    const c = ensureCombat(st);
    c.mobs = [];
    const y = g.heightAt(p.x, p.z) + 1.2;
    st.projectiles.push({ id: 'd1', kind: 'dart', x: p.x + 1, y, z: p.z, vx: 30, vy: 0, vz: 0, life: 2 });
    let stuck = 0;
    for (let i = 0; i < 10; i++) {
      g.tick(0.05);
      for (const e of g.drainEvents()) if (e.type === 'fx' && e.name === 'stick') stuck++;
    }
    expect(stuck).toBe(1);
    expect(st.projectiles.length).toBe(0);
  });
});

describe('C-B2a client: shot model', () => {
  const dart = (over: Partial<ShotLike> = {}): ShotLike => ({ id: 'd', kind: 'dart', x: 0, y: 1, z: 0, vx: 20, vy: -2, vz: 0, ...over });

  it('kinds: sling stone, net, bow arrow, crossbow bolt, blowpipe dart', () => {
    expect([shotKind({ kind: 'dart', sling: 1 }), shotKind({ kind: 'net' }), shotKind({ kind: 'dart', tool: 'bow' }), shotKind({ kind: 'dart', tool: 'crossbow' }), shotKind({ kind: 'dart' })]).toEqual(['stone', 'net', 'arrow', 'bolt', 'dart']);
  });

  it('flying shots point along the velocity', () => {
    const m = new ShotModel();
    m.update([dart({ vx: 0, vz: 10, vy: 10 })], 0.016, flat, () => false);
    expect(m.flying[0]!.yaw).toBeCloseTo(0, 6);
    expect(m.flying[0]!.pitch).toBeCloseTo(Math.PI / 4, 6);
  });

  it('a trunk hit (fx stick) leaves the dart in the bark at its flight angle; it fades after STUCK_SEC', () => {
    const m = new ShotModel();
    m.update([dart({ x: 4.5 })], 0.016, flat, () => false);
    m.stickAt(4.65, 1, 0);
    m.update([], 0.016, flat, () => false);
    expect(m.stuck.length).toBe(1);
    const s = m.stuck[0]!;
    expect(s.where).toBe('tree');
    expect(s.x).toBeGreaterThan(4.65); // nose sunk into the bark
    expect(s.yaw).toBeCloseTo(Math.PI / 2, 6);
    for (let t = 0; t < STUCK_SEC + 0.5; t += 0.25) m.update([], 0.25, flat, () => false);
    expect(m.stuck.length).toBe(0);
  });

  it('ground: a dart that comes down sticks nose-down; one that hit a creature never sticks; nets and stones never stick', () => {
    const m = new ShotModel();
    m.update([dart({ id: 'a', y: 0.3 }), dart({ id: 'b', x: 10, y: 0.4 }), dart({ id: 'n', kind: 'net', y: 0.2 }), dart({ id: 's', sling: 1, y: 0.2 })], 0.016, flat, () => false);
    m.update([], 0.016, flat, (x) => x > 5); // 'b' vanished next to a creature
    expect(m.stuck.map((s) => s.where)).toEqual(['ground']);
    expect(m.stuck[0]!.pitch).toBeLessThanOrEqual(-0.35);
    expect(m.stuck[0]!.y).toBeLessThan(0); // nose below the ground line
  });

  it('a dart that ran out of flight high in the air leaves nothing; at most MAX_STUCK shafts stay', () => {
    const m = new ShotModel();
    m.update([dart({ y: 6 })], 0.016, flat, () => false);
    m.update([], 0.016, flat, () => false);
    expect(m.stuck.length).toBe(0);
    for (let i = 0; i < MAX_STUCK + 5; i++) {
      m.update([dart({ id: `g${i}`, y: 0.2 })], 0.016, flat, () => false);
      m.update([], 0.016, flat, () => false);
    }
    expect(m.stuck.length).toBe(MAX_STUCK);
  });

  it('C-B2b: a room shot sampled at 4 Hz is drawn on its arc at 60 fps — no 5 m jumps — and lands where the rules say', () => {
    const m = new ShotModel();
    const start = { x: 0, y: 1.5, z: 0, vx: 0, vy: 3, vz: 20 };
    const bal = ballisticOf(undefined);
    let maxJump = 0;
    let maxErr = 0;
    let prev: { x: number; y: number; z: number } | null = null;
    const sample = { id: 's', kind: 'dart' as const, ...start };
    for (let f = 0; f < 60; f++) {
      const t = f / 60;
      // the replica only changes every 250 ms (room frame, 2-decimal rounding)
      const st = flight(start, bal, 0, Math.floor(t / 0.25) * 0.25);
      Object.assign(sample, { x: Math.round(st.x * 100) / 100, y: Math.round(st.y * 100) / 100, z: Math.round(st.z * 100) / 100, vx: st.vx, vy: st.vy, vz: st.vz });
      m.update([sample], 1 / 60, () => -50, () => false);
      const d = m.flying[0]!;
      if (prev) maxJump = Math.max(maxJump, Math.hypot(d.x - prev.x, d.y - prev.y, d.z - prev.z));
      const truth = flight(start, bal, 0, t);
      if (f > 0) maxErr = Math.max(maxErr, Math.hypot(d.x - truth.x, d.y - truth.y, d.z - truth.z));
      prev = { x: d.x, y: d.y, z: d.z };
    }
    expect(maxJump).toBeLessThan(0.6); // 20 m/s ÷ 60 fps = 0.34 m (+ a frame of catch-up); without extrapolation: 5 m
    expect(maxErr).toBeLessThan(0.45); // within a frame or two of the rules' arc
  });

  it('C-B2b: a lost frame does not fly the shot off on its own (stops EXTRAPOLATE_MAX past the sample)', () => {
    const m = new ShotModel();
    const s = { id: 'x', kind: 'dart' as const, x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: 20 };
    for (let f = 0; f < 120; f++) m.update([s], 1 / 60, () => -50, () => false);
    expect(m.flying[0]!.z).toBeLessThanOrEqual(20 * EXTRAPOLATE_MAX + 1e-9);
  });

  it('rooms: a shot in the server world reaches a guest replica through 4 Hz frames (what the guest ShotRender draws)', () => {
    const r = new RoomSim({ seed: 7 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'jacqueline' });
    let replica = r.addViewer('kid').state as { projectiles?: { id: string; z: number }[] };
    const p = r.game.state.player.position;
    r.game.state.resources = [];
    r.game.state.projectiles.push({ id: 'room_dart', kind: 'dart', x: p.x, y: r.game.heightAt(p.x, p.z) + 1.5, z: p.z, vx: 0, vy: 2, vz: 18, life: 2 });
    r.invalidate();
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 5; k++) r.advance(0.05); // 250 ms = one frame
      const w = r.frame('kid');
      if (w) replica = applyWire(replica as Json, w) as typeof replica;
      const d = replica.projectiles?.find((x) => x.id === 'room_dart');
      if (d) seen.push(d.z - p.z);
    }
    expect(seen.length).toBeGreaterThanOrEqual(2); // several samples of one ~1 s flight
    expect(seen[1]! - seen[0]!).toBeGreaterThan(3); // ~4.5 m per frame: why the client extrapolates
  });
});
