/* S-fbd6b06 — a straw target per village: placed once clear of buildings; stones / arrows score 1-3 and count as practice. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { STRAW, STRAW_TOAST, strawHit, strawPoints, strawTargets } from '../shared/combat/straw-target.ts';
import { practiceOf } from '../shared/combat/sling-spin.ts';
import type { GameEvent, Projectile } from '../shared/types.ts';

const world = (mode: 'family' | 'classic' = 'family') => {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  g.state.familyMode = mode === 'family';
  return g;
};

describe('S-fbd6b06 straw targets', () => {
  it('one per village, clear of every building, near the centre, and placed once', () => {
    const g = world();
    const t = strawTargets(g.state, g.heightAt);
    expect(t.length).toBe(g.state.villages.length);
    for (const s of t) {
      const v = g.state.villages.find((x) => x.id === s.v)!;
      expect(Math.hypot(s.x - v.center.x, s.z - v.center.z)).toBeLessThanOrEqual(19.01);
      for (const b of v.buildings) expect(Math.hypot(b.x - s.x, b.z - s.z)).toBeGreaterThanOrEqual(STRAW.clear - 0.01);
      for (const b of g.state.builds) expect(Math.hypot(b.x - s.x, b.z - s.z)).toBeGreaterThanOrEqual(STRAW.clearPiece - 0.01);
    }
    expect(strawTargets(g.state, g.heightAt)).toEqual(t);
    expect(strawTargets(world().state, g.heightAt)).toEqual(t); // deterministic: a client computes the same spots
  });

  it('points: bull 3, inner 2, outer 1, outside 0', () => {
    expect(strawPoints(0.05)).toBe(3);
    expect(strawPoints(0.3)).toBe(2);
    expect(strawPoints(0.5)).toBe(1);
    expect(strawPoints(0.7)).toBe(0);
  });

  it('a stone in the bull stops, says +3 and counts as sling practice; a near miss flies on', () => {
    const g = world();
    const st = g.state;
    const t = strawTargets(st, g.heightAt)[0]!;
    const cy = g.heightAt(t.x, t.z) + STRAW.faceH;
    const me = st.activeId;
    const p0 = practiceOf(st, me, 'sling');
    const ev: GameEvent[] = [];
    const stone = { id: 's1', kind: 'dart', sling: 1, tool: 'sling', owner: me, x: t.x + 0.05, y: cy, z: t.z, vx: 0, vy: 0, vz: 0, life: 2, pw: 1 } as Projectile;
    expect(strawHit(st, stone, 0.05, g.heightAt, ev)).toBe(true);
    expect(ev.find((e) => e.type === 'toast')).toMatchObject({ key: STRAW_TOAST, args: { pts: 3 } });
    expect(ev.some((e) => e.type === 'fx' && (e as { name?: string }).name === 'straw:hit:stone')).toBe(true);
    expect(practiceOf(st, me, 'sling')).toBeGreaterThan(p0);
    const miss = { ...stone, id: 's2', x: t.x + 1.2 };
    expect(strawHit(st, miss, 0.05, g.heightAt, [])).toBe(false);
  });

  it('head-on: an arrow along the face normal through the centre scores 3, 0.3 m off scores 2 (not the rim it enters by)', () => {
    const g = world();
    const st = g.state;
    const t = strawTargets(st, g.heightAt)[0]!;
    const cy = g.heightAt(t.x, t.z) + STRAW.faceH;
    const nx = Math.sin(t.yaw);
    const nz = Math.cos(t.yaw);
    const fly = (off: number) => {
      const ev: GameEvent[] = [];
      const pr = { id: 'h', kind: 'dart', tool: 'bow', owner: st.activeId, x: t.x + nx * 2, y: cy + off, z: t.z + nz * 2, vx: -nx * 30, vy: 0, vz: -nz * 30, life: 2, pw: 1 } as Projectile;
      for (let i = 0; i < 10; i++) {
        pr.x += pr.vx * 0.05; pr.y += pr.vy * 0.05; pr.z += pr.vz * 0.05;
        if (strawHit(st, pr, 0.05, g.heightAt, ev)) break;
      }
      return (ev.find((e) => e.type === 'toast') as { args?: { pts?: number } } | undefined)?.args?.pts;
    };
    expect(fly(0.02)).toBe(3);
    expect(fly(0.3)).toBe(2);
    expect(fly(0.5)).toBe(1);
    expect(fly(0.8)).toBeUndefined();
  });

  it('a real arrow shot at the target from 8 m lands in it (Family)', () => {
    const g = world();
    const st = g.state;
    const t = strawTargets(st, g.heightAt)[0]!;
    const cy = g.heightAt(t.x, t.z) + STRAW.faceH;
    const me = st.activeId;
    const p0 = practiceOf(st, me, 'bow');
    // fly an arrow straight at the face centre through the real projectile loop
    st.projectiles.push({ id: 'a1', kind: 'dart', tool: 'bow', owner: me, x: t.x - 8, y: cy + 0.1, z: t.z, vx: 40, vy: 0.5, vz: 0, life: 3, pw: 1 } as Projectile);
    const toasts: string[] = [];
    for (let i = 0; i < 20 && st.projectiles.some((q) => q.id === 'a1'); i++) {
      g.tick(0.05);
      for (const e of g.drainEvents()) if (e.type === 'toast') toasts.push(e.key);
    }
    expect(st.projectiles.some((q) => q.id === 'a1')).toBe(false);
    expect(toasts).toContain(STRAW_TOAST);
    expect(practiceOf(st, me, 'bow')).toBeGreaterThan(p0);
  });
});

/* S-d15d60b — 5 hits at one target make a round; the toast says the score and the person's best; a new best is cheered. */
import { STRAW_BEST_TOAST, STRAW_ROUND, STRAW_ROUND_TOAST, strawRound } from '../shared/combat/straw-target.ts';
describe('S-d15d60b straw rounds', () => {
  it('5 hits → round toast with best; a better round → best toast; another target restarts the count', () => {
    const g = world();
    const st = g.state;
    const ev: GameEvent[] = [];
    const go = (pts: number[], v = 'meadow') => { for (const p of pts) strawRound(st, 'kid', v, p, ev); };
    go([3, 2, 1, 2]);
    expect(ev).toHaveLength(0);
    go([3]);
    expect(ev.pop()).toMatchObject({ key: STRAW_ROUND_TOAST, args: { pts: 11, max: 15, best: 11 }, pid: 'kid' });
    go([1, 1, 1, 1, 1]);
    expect(ev.pop()).toMatchObject({ key: STRAW_ROUND_TOAST, args: { pts: 5, best: 11 } });
    go([3, 3, 3]);
    go([3, 3], 'ridge'); // moved to another target: that round starts again
    expect(ev).toHaveLength(0);
    go([3, 3, 3], 'ridge');
    expect(ev.pop()).toMatchObject({ key: STRAW_BEST_TOAST, args: { pts: 15, best: 15 } });
    expect(st.combat!.strawBest!.kid).toBe(15);
    expect(STRAW_ROUND).toBe(5);
  });
});
