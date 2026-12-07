// CQ2-f: daylight temperament of grounded wildlife (shared/combat/temperament.ts). Real game, 20 Hz.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, MOB_DEFS } from '../shared/combat/mobs.ts';
import { BOAR_SURPRISE_R, WOLF_SHADOW_R, isDaylight } from '../shared/combat/temperament.ts';

function meet(id: string, o: { tod: number; friend: boolean; dist?: number; hardcore?: boolean; poke?: boolean }) {
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = !o.hardcore;
  st.parental.hardcoreUnlocked = !!o.hardcore;
  st.timeOfDay = o.tod;
  st.resources = [];
  const p = st.player.position;
  const jac = st.companions?.jacqueline as { controller?: string; mode?: string; x: number; z: number } | undefined;
  if (jac) Object.assign(jac, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
  if (o.friend) (st as unknown as { slices: Record<string, unknown> }).slices = { p2: { player: { ...structuredClone(st.player), position: { x: p.x - 2, y: p.y, z: p.z } }, vitals: structuredClone(st.vitals) } };
  const c = ensureCombat(st);
  c.mobs = [];
  c.bosses = [];
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const n = Math.max(1, MOB_DEFS[id]!.pack?.[1] ?? 1);
  const d0 = o.dist ?? 12;
  const uids = new Set<string>();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = spawnMob(st, id, p.x + d0 * Math.sin(a), p.z + d0 * Math.cos(a), env)!;
    if (o.poke) m.bar -= 1;
    uids.add(m.uid);
  }
  let tele = 0;
  let minD = Infinity;
  for (let t = 0; t < 20; t += 0.05) {
    st.timeOfDay = o.tod; // hold the hour
    g.tick(0.05);
    for (const e of g.drainEvents()) if (e.type === 'mob' && e.mob === id && e.name === 'telegraph') tele++;
    for (const m of c.mobs) if (uids.has(m.uid)) minD = Math.min(minD, Math.hypot(m.x - p.x, m.z - p.z));
  }
  return { tele, minD };
}

describe('CQ2-f daylight temperament', () => {
  it('daylight is after dawn and before dusk', () => {
    const s = createGame({ seed: 1 }).state;
    for (const [tod, day] of [[0.5, true], [0.3, true], [0.72, false], [0.9, false], [0.1, false]] as const) {
      s.timeOfDay = tod;
      expect(isDaylight(s), String(tod)).toBe(day);
    }
  });

  for (const hardcore of [false, true]) {
    it(`${hardcore ? 'Hardcore' : 'Family'}: by day wolves shadow two players at ~${WOLF_SHADOW_R} m and never wind up`, () => {
      const r = meet('touched_wolf', { tod: 0.5, friend: true, hardcore });
      expect(r.tele).toBe(0);
      expect(r.minD).toBeGreaterThan(WOLF_SHADOW_R - 3);
    });
  }

  it('a lone player by day, or two players at dusk: the wolves hunt as before', () => {
    expect(meet('touched_wolf', { tod: 0.5, friend: false, hardcore: true }).tele).toBeGreaterThan(0);
    expect(meet('touched_wolf', { tod: 0.74, friend: true, hardcore: true }).tele).toBeGreaterThan(0);
  });

  it('a wolf that has been hit is provoked: no more restraint', () => {
    expect(meet('touched_wolf', { tod: 0.5, friend: true, hardcore: true, poke: true }).tele).toBeGreaterThan(0);
  });

  it(`by day an unhit boar stands and watches from 12 m; inside ${BOAR_SURPRISE_R} m, at night, or once hit it charges`, () => {
    const watch = meet('touched_boar', { tod: 0.5, friend: false, hardcore: true, dist: 12 });
    expect(watch.tele).toBe(0);
    expect(watch.minD).toBeGreaterThan(BOAR_SURPRISE_R);
    expect(meet('touched_boar', { tod: 0.5, friend: false, hardcore: true, dist: 6 }).tele).toBeGreaterThan(0);
    expect(meet('touched_boar', { tod: 0.9, friend: false, hardcore: true, dist: 12 }).tele).toBeGreaterThan(0);
    expect(meet('touched_boar', { tod: 0.5, friend: false, hardcore: true, dist: 12, poke: true }).tele).toBeGreaterThan(0);
  });
});
