// C-B2a: tree trunks stop shots (rules) and the client keeps darts / arrows stuck in wood and ground (shot-model.ts).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameEvent, Projectile } from '../shared/types.ts';
import { trunkHit, TRUNK_R } from '../shared/combat/ballistics.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import { ShotModel, shotKind, STUCK_SEC, MAX_STUCK, type ShotLike } from '../client/src/combat/shot-model.ts';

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
});
