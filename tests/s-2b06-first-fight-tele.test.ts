/* S-2b06733 — a person's first fight: the first 6 mob wind-ups aimed at them last ×1.2 (the event says so, and the strike
   really comes that much later); the 7th is back to the rule; another person in the room gets their own first six. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ensureCombat, lightAt, MOB_DEFS, spawnMob, teleSeconds, type MobState } from '../shared/combat/mobs.ts';
import type { Game } from '../shared/types.ts';
import { FIRST_TELES, FIRST_TELE_MUL, firstTeles, startTele, teleOf } from '../shared/combat/first-fight-tele.ts';
import { combatWire } from '../server/world/wire.ts';

const mobId = Object.keys(MOB_DEFS).find((k) => MOB_DEFS[k]!.attack)!;
function setup(family = false) {
  const g = createGame({ seed: 9 });
  if (!family) g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  const def = MOB_DEFS[mobId]!;
  const m = { uid: 'qa-m', id: mobId, mode: 'idle', t: 0, x: 0, z: 0, yaw: 0, target: null } as unknown as MobState;
  return { g, def, m };
}

describe('S-2b06733 first-fight wind-ups', () => {
  for (const family of [false, true]) {
    it(`${family ? 'Family' : 'Classic'}: 6 slower wind-ups per person, then the rule; per pid`, () => {
      const { g, def, m } = setup(family);
      const base = teleSeconds(g.state, def);
      for (let i = 0; i < FIRST_TELES; i++) {
        expect(startTele(g.state, m, def, 'p1')).toBeCloseTo(base * FIRST_TELE_MUL, 2);
        expect(teleOf(g.state, m, def)).toBeCloseTo(base * FIRST_TELE_MUL, 2);
      }
      expect(firstTeles(g.state, 'p1')).toBe(FIRST_TELES);
      expect(startTele(g.state, m, def, 'p1')).toBe(base);
      expect(m.tl).toBeUndefined();
      expect(startTele(g.state, m, def, 'p2')).toBeCloseTo(base * FIRST_TELE_MUL, 2); // her own first fight
      expect(startTele(g.state, m, def, null)).toBe(base);
    });
  }
  it('the floors still hold under the slowdown (Family ≥ 1.2 s)', () => {
    const { g, def, m } = setup(true);
    expect(startTele(g.state, m, def, 'p1')).toBeGreaterThanOrEqual(1.2 * FIRST_TELE_MUL - 1e-9);
  });
  it('the wire carries the slower wind-up, not the per-person count', () => {
    const { g, def, m } = setup();
    startTele(g.state, m, def, 'p1');
    const c = ensureCombat(g.state);
    c.mobs.push(m);
    const w = combatWire(JSON.parse(JSON.stringify(c))) as { mobs: { tl?: number }[]; ftele?: unknown };
    expect(w.mobs[0]!.tl).toBe(m.tl);
    expect(w.ftele).toBeUndefined();
  });
});

// a real fight in the sim: the first wind-up at a fresh person is ×1.2, after six it is back to the rule
const night = (g: Game) => { g.state.timeOfDay = 0.9; };
function goDark(g: Game) {
  night(g);
  const c = g.state.camp;
  for (let r = 60; r < 600; r += 20)
    for (let a = 0; a < 16; a++) {
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) ok = lightAt(g.state, x + Math.cos(k) * 45, z + Math.sin(k) * 45, undefined, false) === 0;
      if (ok && lightAt(g.state, x + 8, z, undefined, false) === 0) {
        Object.assign(g.state.player.position, { x, z, y: g.heightAt(x, z) });
        return g.state.player.position;
      }
    }
  throw new Error('no dark spot');
}
function windUp(seenBefore: number) {
  const g = createGame({ seed: 13 });
  g.state.familyMode = true;
  const p = goDark(g);
  Object.assign(g.state.companions.jacqueline, { mode: 'wait', x: p.x - 15, z: p.z - 15 });
  if (seenBefore) (ensureCombat(g.state).ftele ??= {})[g.state.activeId] = seenBefore;
  const m = spawnMob(g.state, 'shadow_leaper', p.x + 3, p.z, { events: [] as never[], heightAt: g.heightAt })!;
  let t = 0, start = -1, end = -1, dur = -1;
  for (; t < 30 && end < 0; t += 0.05) {
    night(g);
    g.tick(0.05);
    for (const e of g.drainEvents() as { type: string; name?: string; uid?: string; dur?: number }[]) if (e.type === 'mob' && e.name === 'telegraph' && e.uid === m.uid && dur < 0) dur = e.dur!;
    const mm = g.state.combat!.mobs.find((x) => x.uid === m.uid);
    if (mm?.mode === 'telegraph' && start < 0) start = t;
    if (mm?.mode === 'attack' && start >= 0 && end < 0) end = t;
  }
  return { dur, took: end - start, base: teleSeconds(g.state, MOB_DEFS.shadow_leaper!) };
}

describe('S-2b06733 in the real sim', () => {
  it('a fresh person: the wind-up event and the real strike come 1.2× later', () => {
    const r = windUp(0);
    expect(r.dur).toBeCloseTo(r.base * FIRST_TELE_MUL, 2);
    expect(r.took).toBeGreaterThanOrEqual(r.base * FIRST_TELE_MUL - 0.06);
  });
  it('after six wind-ups: back to the rule', () => {
    const r = windUp(FIRST_TELES);
    expect(r.dur).toBe(r.base);
    expect(r.took).toBeLessThan(r.base * FIRST_TELE_MUL - 0.06);
  });
});
