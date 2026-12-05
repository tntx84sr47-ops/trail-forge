/* B1 K7 — Hardcore rules: adult + PIN gate (single player and rooms), knock-out without item loss in both modes,
   respawn shield, offline invulnerability, PvE only; caught animals (K6 pen) survive a save. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { validateForPlayer } from '../shared/multi.ts';
import { playersOf, strikePlayer, type CombatEnv } from '../shared/combat/mobs.ts';
import { RESPAWN_SHIELD, canHurtPlayer, downs, knockOut, shielded, tickHardcore } from '../shared/combat/hardcore.ts';
import { pen } from '../shared/combat/capture.ts';
import { gentle } from '../shared/combat/rules.ts';
import { simBoss } from './b1-balance-sim.ts';

const env = (g: Game): CombatEnv => ({ events: [] as GameEvent[], heightAt: g.heightAt });
const toasts = (g: Game) => g.drainEvents().filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);

/** A Family world (createGame alone is Classic: Family off but not unlocked — gentle as well). */
function familyGame(): Game {
  const g = createGame({ seed: 7 });
  g.command({ type: 'setFamily', on: true });
  return g;
}
function hardcoreGame(): Game {
  const g = familyGame();
  g.command({ type: 'unlockPin', pin: '2468' } as never); // L15: child→adult needs the PIN
  g.command({ type: 'setProfile', profile: 'adult' });
  g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' } as never);
  g.command({ type: 'setFamily', on: false });
  return g;
}
/** A full bag plus worn gear, one of them broken (dur 0): nothing may change on a knock-out. */
function kit(g: Game) {
  g.state.inventory.length = 0;
  g.state.inventory.push({ id: 'wood', qty: 40 }, { id: 'stone', qty: 12 }, { id: 'axe', qty: 1, dur: 0, uid: 'axe_broken' }, { id: 'rope', qty: 3 });
  g.state.equipment = { ...g.state.equipment, chest: 'hide_vest' };
  return JSON.stringify({ inv: g.state.inventory, eq: g.state.equipment, eqQ: (g.state as { equipQ?: unknown }).equipQ ?? null });
}
const snap = (g: Game) => JSON.stringify({ inv: g.state.inventory, eq: g.state.equipment, eqQ: (g.state as { equipQ?: unknown }).equipQ ?? null });

describe('B1 K7: who may play Hardcore', () => {
  it('single player: a child cannot turn Family off (toast, still Family)', () => {
    const g = familyGame();
    expect(g.state.parental.profile).toBe('child');
    g.command({ type: 'setFamily', on: false });
    expect(g.state.familyMode).toBe(true);
    expect(toasts(g)).toContain('toast.mp_hardcore_adults_only');
  });

  it('single player: an adult needs the PIN unlock first; then Hardcore is allowed', () => {
    const g = familyGame();
    g.command({ type: 'unlockPin', pin: '2468' } as never); // L15: child→adult needs the PIN
    g.command({ type: 'setProfile', profile: 'adult' });
    g.state.parental.pinOkUntil = 0; // the PIN window ran out: Hardcore still needs its own unlock
    g.command({ type: 'setFamily', on: false });
    expect(g.state.familyMode).toBe(true);
    g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' } as never);
    expect(g.state.parental.hardcoreUnlocked).toBe(true);
    g.command({ type: 'setFamily', on: false });
    expect(g.state.familyMode).toBe(false);
    g.command({ type: 'setFamily', on: true }); // back to Family is always allowed
    expect(g.state.familyMode).toBe(true);
  });

  it('a child profile can never unlock Hardcore, even with the right PIN', () => {
    const g = familyGame();
    g.command({ type: 'setPin', pin: '2468' });
    g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' } as never);
    expect(g.state.parental.hardcoreUnlocked).toBe(false);
    g.command({ type: 'setFamily', on: false });
    expect(g.state.familyMode).toBe(true);
  });

  it('rooms: a child member is rejected, an adult member passes (the server gate decides there)', () => {
    const child = { id: 'k', profile: 'child' as const, char: 'jacqueline' as const, online: true, host: true };
    const adult = { id: 'a', profile: 'adult' as const, char: 'hero' as const, online: true, host: true };
    expect(validateForPlayer({ type: 'setFamily', on: false }, child, false)).toBe('hardcore_adults_only');
    expect(validateForPlayer({ type: 'setFamily', on: false }, adult, false)).toBeNull();
    expect(validateForPlayer({ type: 'jump' } as never, child, true)).toBe('hardcore_adults_only');
  });

  it('PvE only: no player can hurt another player', () => {
    expect(canHurtPlayer('p1', 'p2')).toBe(false);
  });
});

describe('B1 K7: knock-out without item loss', () => {
  it('Hardcore: 0 health → camp, 30 % health, bag and worn (even broken) gear unchanged, spot remembered', () => {
    const g = hardcoreGame();
    const before = kit(g);
    const me = playersOf(g.state)[0]!;
    me.pos.x = g.state.camp.x + 60;
    me.pos.z = g.state.camp.z + 60;
    const e = env(g);
    strikePlayer(g.state, me, 0, g.state.vitals.hp + 50, e, (name, extra) => ({ type: 'mob', name, uid: 'm', mob: 'x', x: 0, z: 0, yaw: 0, ...extra }) as GameEvent);
    expect(g.state.vitals.hp).toBeCloseTo(g.state.vitals.maxHp * 0.3, 5);
    expect(Math.hypot(me.pos.x - g.state.camp.x, me.pos.z - (g.state.camp.z + 4))).toBeLessThan(0.01);
    expect(snap(g)).toBe(before);
    expect(downs(g.state)[me.id]).toMatchObject({ x: g.state.camp.x + 60, z: g.state.camp.z + 60, cause: 'mob', n: 1 });
    expect(e.events.some((x) => x.type === 'toast' && x.key === 'toast.knocked_out')).toBe(true);
  });

  it('respawn shield: no damage for 5 s after waking at camp, then hits land again', () => {
    const g = hardcoreGame();
    const me = playersOf(g.state)[0]!;
    const e = env(g);
    const mk = (name: string, extra: { pid: string }) => ({ type: 'mob', name, uid: 'm', mob: 'x', x: 0, z: 0, yaw: 0, ...extra }) as GameEvent;
    strikePlayer(g.state, me, 0, 9999, e, mk);
    const hp = g.state.vitals.hp;
    expect(shielded(g.state, me.id)).toBe(true);
    strikePlayer(g.state, me, 0, 10, e, mk);
    expect(g.state.vitals.hp).toBe(hp);
    for (let t = 0; t < RESPAWN_SHIELD + 0.1; t += 0.1) tickHardcore(g.state, 0.1);
    strikePlayer(g.state, me, 0, 10, e, mk);
    expect(g.state.vitals.hp).toBe(hp - 10);
  });

  it('Family and Classic: the same hits only tire — health never drops, no knock-out, nothing changes in the bag', () => {
    for (const g of [familyGame(), createGame({ seed: 7 })]) {
    const before = kit(g);
    const hp0 = g.state.vitals.hp;
    const me = playersOf(g.state)[0]!;
    const e = env(g);
    for (let i = 0; i < 30; i++) strikePlayer(g.state, me, 8, 9999, e, (name, extra) => ({ type: 'mob', name, uid: 'm', mob: 'x', x: 0, z: 0, yaw: 0, ...extra }) as GameEvent);
    expect(g.state.vitals.hp).toBe(hp0);
    expect(downs(g.state)[me.id]).toBeUndefined();
    expect(snap(g)).toBe(before);
    }
  });

  it('Classic (Family off without the unlock) is gentle like Family; a Family room and a Hardcore room load with their own rules', async () => {
    const g = createGame({ seed: 7 });
    expect(g.state.familyMode).toBe(false);
    expect(gentle(g.state)).toBe(true);
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const fam = new RoomSim({ seed: 1 });
    const hc = new RoomSim({ seed: 1, hardcore: true });
    expect(fam.game.state.familyMode).toBe(true);
    expect(gentle(fam.game.state)).toBe(true);
    expect(hc.game.state.familyMode).toBe(false);
    expect(gentle(hc.game.state)).toBe(false);
    // A phone keeps its own `parental` (never unlocked on a guest phone): the rules ride in the combat section.
    const { combatWire } = await import('../server/world/wire.ts');
    const wire = combatWire(JSON.parse(JSON.stringify(hc.game.state.combat))) as { hc?: number };
    expect(wire.hc).toBe(1);
    expect(gentle({ familyMode: false, parental: { hardcoreUnlocked: false }, combat: wire })).toBe(false);
    expect((combatWire(JSON.parse(JSON.stringify(fam.game.state.combat))) as { hc?: number }).hc).toBeUndefined();
  });

  it('a real Hardcore boss fight at level 1 with knock-outs loses no item; Family loses none either', () => {
    const hc = simBoss('boss_tinnik', { mode: 'hardcore', level: 1, members: 1, dodge: 0, cap: 900 });
    expect(hc.knockouts).toBeGreaterThan(0);
    expect(hc.itemsLost).toBe(0);
    const fam = simBoss('boss_tinnik', { mode: 'family', level: 1, members: 1, dodge: 0 });
    expect(fam.knockouts).toBe(0);
    expect(fam.itemsLost).toBe(0);
  });

  it('offline characters are invulnerable: not a mob target, and knockOut refuses them', () => {
    const g = hardcoreGame();
    g.state.players[g.state.activeId]!.online = false;
    expect(playersOf(g.state).some((p) => p.id === g.state.activeId)).toBe(false);
    const pos = { ...g.state.player.position };
    g.state.vitals.hp = 0;
    expect(knockOut(g.state, g.state.activeId, g.state.player.position, g.state.vitals, 'mob', g.heightAt, [])).toBe(false);
    expect(g.state.vitals.hp).toBeGreaterThanOrEqual(1);
    expect(g.state.player.position.x).toBe(pos.x);
  });
});

describe('B1 K7: caught animals are kept', () => {
  it('combat.pen survives save → load', () => {
    const g = createGame({ seed: 7 });
    pen(g.state).push({ kind: 'deer', n: 2 }, { kind: 'rabbit', n: 1 });
    const save = g.serialize();
    const h = createGame({ seed: 7 });
    h.deserialize(save);
    expect(pen(h.state)).toEqual([{ kind: 'deer', n: 2 }, { kind: 'rabbit', n: 1 }]);
  });
});
