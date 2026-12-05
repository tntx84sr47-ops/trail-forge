/* B1 K9 — companions in combat: Jacqueline's orders (follow / wait / guard) and calming help, pets by training level,
   the child never targeted in Family / Classic (mobs and bosses), Adam never a combat member, companions step out of
   telegraphs and never die. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ensureCombat, inShapeAt, MOB_DEFS, playersOf, spawnMob, tickMobs, type CombatEnv } from '../shared/combat/mobs.ts';
import { spawnBoss, tickBosses } from '../shared/combat/bosses.ts';
import { petLevel, targetable, tickCompanions, GUARD_R } from '../shared/combat/companions.ts';
import { RoomSim } from '../server/world/room-sim.ts';

const env = (g: Game): CombatEnv => ({ events: [] as GameEvent[], heightAt: g.heightAt });
function world(): Game {
  const g = createGame({ seed: 41 });
  g.command({ type: 'setFamily', on: true });
  g.state.timeOfDay = 0.5;
  g.state.pet.task = 'idle';
  return g;
}
const jac = (g: Game) => g.state.companions.jacqueline;
const tick = (g: Game, sec: number, each?: () => void) => {
  for (let t = 0; t < sec; t += 0.05) {
    each?.();
    g.tick(0.05);
  }
};

describe('B1 K9: Jacqueline orders', () => {
  it('follow keeps her 2–4 m behind; wait keeps her put; guard holds the spot even when the hero walks off', () => {
    const g = world();
    const p = g.state.player.position;
    g.command({ type: 'jacquelineOrder', mode: 'follow' });
    tick(g, 3, () => (p.x += 0.1));
    expect(Math.hypot(jac(g).x - p.x, jac(g).z - p.z)).toBeLessThan(6);
    g.command({ type: 'jacquelineOrder', mode: 'wait' });
    const w = { x: jac(g).x, z: jac(g).z };
    tick(g, 2, () => (p.x += 0.1));
    expect(Math.hypot(jac(g).x - w.x, jac(g).z - w.z)).toBeLessThan(0.5);
    g.command({ type: 'jacquelineOrder', mode: 'guard' });
    expect(jac(g).mode).toBe('guard');
    expect(g.drainEvents().some((e) => e.type === 'fx' && e.name === 'jac:guard')).toBe(true);
    const gp = { x: jac(g).x, z: jac(g).z };
    tick(g, 2, () => (p.x += 0.1));
    expect(Math.hypot(jac(g).x - gp.x, jac(g).z - gp.z)).toBeLessThan(0.5);
  });

  it('Family: she calms a mob that goes for the hero; on guard she also calms one that wanders near her spot', () => {
    const g = world();
    const p = g.state.player.position;
    const m = spawnMob(g.state, 'touched_wolf', jac(g).x + 2, jac(g).z, env(g))!;
    m.target = g.state.activeId;
    m.mode = 'recover';
    const bar0 = m.bar;
    tickCompanions(g.state, 1.01, env(g));
    expect(m.bar).toBeLessThan(bar0);
    // guard: a mob with no target near her spot is calmed too (within GUARD_R)
    g.command({ type: 'jacquelineOrder', mode: 'guard' });
    p.x += 40;
    const idle = spawnMob(g.state, 'touched_boar', jac(g).x + GUARD_R - 1, jac(g).z, env(g))!;
    const b0 = idle.bar;
    tickCompanions(g.state, 1.01, env(g));
    expect(idle.bar).toBeLessThan(b0);
  });

  it('Hardcore: she does not fight (no calming help) and hides behind the hero', () => {
    const g = world();
    g.command({ type: 'unlockPin', pin: '2468' } as never); // L15: child→adult needs the PIN
    g.command({ type: 'setProfile', profile: 'adult' });
    g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' } as never);
    g.command({ type: 'setFamily', on: false });
    const m = spawnMob(g.state, 'touched_wolf', jac(g).x + 2, jac(g).z, env(g))!;
    m.target = g.state.activeId;
    m.mode = 'recover';
    const bar0 = m.bar;
    tickCompanions(g.state, 1.01, env(g));
    expect(m.bar).toBe(bar0);
    g.tick(0.05);
    expect(jac(g).anim).toBe('crouch');
    expect(jac(g).invulnerable).toBe(true);
  });
});

describe('B1 K9: pets assist by training level', () => {
  it('Luna (4 skills) calms faster than Bagel (2); an idle pet does not help', () => {
    expect(petLevel('luna')).toBe(4);
    expect(petLevel('bagel')).toBe(2);
    const drop = (id: 'luna' | 'bagel', task: 'follow' | 'idle') => {
      const g = world();
      Object.assign(jac(g), { mode: 'wait', x: g.state.player.position.x - 15, z: g.state.player.position.z - 15 });
      Object.assign(g.state.pet, { id, task, x: g.state.player.position.x + 30, z: g.state.player.position.z });
      const m = spawnMob(g.state, 'touched_wolf', g.state.pet.x + 2, g.state.pet.z, env(g))!;
      m.target = g.state.activeId;
      m.mode = 'recover';
      const b0 = m.bar;
      tickCompanions(g.state, 1.01, env(g));
      return b0 - m.bar;
    };
    expect(drop('luna', 'follow')).toBeGreaterThan(drop('bagel', 'follow'));
    expect(drop('bagel', 'follow')).toBeGreaterThan(0);
    expect(drop('luna', 'idle')).toBe(0);
  });
});

describe('B1 K9: the child is never a target in Family / Classic', () => {
  function room(familyMode: boolean) {
    const r = new RoomSim({ seed: 9 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'jacqueline' });
    const st = r.game.state;
    st.familyMode = familyMode; // false without the unlock = Classic
    st.timeOfDay = 0.5;
    st.pet.task = 'idle';
    return r;
  }
  it.each([true, false])('family=%s: wolves next to the kid never pick her and never tire her; the dad is picked', (fam) => {
    const r = room(fam);
    const st = r.game.state;
    expect(targetable(st, 'kid')).toBe(false);
    expect(targetable(st, 'dad')).toBe(true);
    const kid = r.game.playerView('kid')!;
    r.place('dad', kid.player.position.x + 200, kid.player.position.z, 0);
    const e = env(r.game);
    for (let i = 0; i < 3; i++) spawnMob(st, 'touched_wolf', kid.player.position.x + 4 + i, kid.player.position.z, e);
    const stam0 = r.game.playerView('kid')!.vitals.stamina;
    for (let t = 0; t < 20; t += 0.05) {
      tickMobs(st, 0.05, e);
      for (const m of ensureCombat(st).mobs) expect(m.target).not.toBe('kid');
    }
    expect(r.game.playerView('kid')!.vitals.stamina).toBeGreaterThanOrEqual(stam0);
    // the dad walks up: now the pack goes for him
    const k = r.game.playerView('kid')!.player.position;
    r.place('dad', k.x + 8, k.z, -Math.PI / 2);
    for (let t = 0; t < 4; t += 0.05) tickMobs(st, 0.05, e);
    expect(ensureCombat(st).mobs.some((m) => m.target === 'dad')).toBe(true);
  });

  it('a boss next to only the kid waits (no wind-up at her); with the dad in the arena it goes for him', () => {
    const r = room(true);
    const st = r.game.state;
    const k = r.game.playerView('kid')!.player.position;
    r.place('dad', k.x + 300, k.z, 0);
    const e = env(r.game);
    const b = spawnBoss(st, 'boss_breakwood', k.x + 5, k.z, e)!;
    for (let t = 0; t < 8; t += 0.05) tickBosses(st, 0.05, e);
    expect(e.events.some((x) => x.type === 'boss' && x.name === 'telegraph')).toBe(false);
    r.place('dad', k.x + 3, k.z + 3, 0);
    for (let t = 0; t < 8; t += 0.05) tickBosses(st, 0.05, e);
    const tele = e.events.find((x) => x.type === 'boss' && x.name === 'telegraph') as { x: number; z: number } | undefined;
    expect(tele).toBeDefined();
    expect(b.mode).not.toBe('calmed');
  });

  it('Adam is never a combat member (carried or not)', () => {
    const g = world();
    for (const carried of [false, true]) {
      g.state.companion.carried = carried;
      expect(playersOf(g.state).some((p) => p.id === 'adam')).toBe(false);
    }
  });
});

describe('B1 K9: companions never die — they step out of a telegraph', () => {
  it('a wolf winding up at Jacqueline: she hops out of the shape before it lands', () => {
    const g = world();
    const j = jac(g);
    const m = spawnMob(g.state, 'touched_wolf', j.x + 1.5, j.z, env(g))!;
    m.mode = 'telegraph';
    m.t = 0;
    m.yaw = Math.atan2(j.x - m.x, j.z - m.z);
    m.aim = { x: m.x, z: m.z, yaw: m.yaw };
    const a = MOB_DEFS[m.id]!.attack;
    expect(inShapeAt(m.aim, a, j.x, j.z)).toBe(true);
    for (let i = 0; i < 4 && inShapeAt(m.aim, a, j.x, j.z); i++) tickCompanions(g.state, 0.05, env(g));
    expect(inShapeAt(m.aim, a, j.x, j.z)).toBe(false);
    expect(j.invulnerable || j.controller === 'ai').toBe(true);
  });
});
