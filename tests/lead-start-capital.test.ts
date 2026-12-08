/**
 * LEAD starting capital (shared/start-capital.ts): every family member opens with MEMBER_START coins of their own, every
 * village with max(VILLAGE_MIN, residents × VILLAGE_PER_RESIDENT) in its treasury. One-time and idempotent: new worlds at
 * creation, new members when they join, old saves / rooms once on their next load; nobody loses coins, nobody is granted twice.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { deserializeSave, applySaveBlob, serializeState } from '../shared/save.ts';
import { MEMBER_START, VILLAGE_MIN, VILLAGE_PER_RESIDENT, grantStartCapital, villageCapital } from '../shared/start-capital.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));

describe('starting capital', () => {
  it('a new world: the player has MEMBER_START coins, every village a real treasury', () => {
    for (const worldV of [1, 2] as const) {
      const g = createGame({ seed: 11, worldV } as never);
      expect(g.state.coins).toBe(MEMBER_START);
      expect(g.state.villages.length).toBeGreaterThan(0);
      for (const v of g.state.villages) {
        expect(v.stock.coins, v.id).toBeGreaterThanOrEqual(villageCapital(v.population.length));
        expect(v.stock.coins).toBeGreaterThanOrEqual(VILLAGE_MIN);
      }
    }
    expect(villageCapital(10)).toBe(10 * VILLAGE_PER_RESIDENT);
    expect(villageCapital(2)).toBe(VILLAGE_MIN);
  });

  it('every family member gets their own purse, once (room: seed host, a child joining later)', () => {
    const r = new RoomSim({ seed: 5 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' } as never);
    const s = r.game.state;
    expect(acc(s, 'dad').coins).toBe(MEMBER_START);
    expect(acc(s, 'kid').coins).toBe(MEMBER_START);
    for (let k = 0; k < 4; k++) r.advance(0.25);
    acc(s, 'kid').coins = 3; // spent her money
    expect(grantStartCapital(s)).toBe(0); // never twice
    expect(acc(s, 'kid').coins).toBe(3);
    // a room restored from its save gets nothing new and its bytes stay the same
    const saved = r.save();
    const r2 = new RoomSim({ seed: 5, save: saved });
    expect(r2.save()).toBe(saved);
  });

  it('an old world saved before the capital existed gets it once on load; a second load adds nothing; nobody loses coins', () => {
    const g = createGame({ seed: 3 } as never);
    const s = g.state;
    // make it look like a pre-capital save: small purse and treasuries, no flags
    s.coins = 37;
    for (const v of s.villages) v.stock.coins = 9;
    s.villages[0]!.stock.coins = 5000; // a village that grew rich keeps its money
    delete (s.market as { capital?: unknown }).capital;
    const blob = deserializeSave(serializeState(s))!;
    const g2 = createGame({ seed: 3 } as never);
    applySaveBlob(g2.state, blob);
    expect(g2.state.coins).toBe(MEMBER_START);
    expect(g2.state.villages[0]!.stock.coins).toBe(5000);
    for (const v of g2.state.villages.slice(1)) expect(v.stock.coins).toBe(villageCapital(v.population.length));
    // spend, save, load again: no second grant
    g2.state.coins = 12;
    for (const v of g2.state.villages) v.stock.coins = 1;
    const blob2 = deserializeSave(serializeState(g2.state))!;
    const g3 = createGame({ seed: 3 } as never);
    applySaveBlob(g3.state, blob2);
    expect(g3.state.coins).toBe(12);
    expect(g3.state.villages.every((v) => v.stock.coins === 1)).toBe(true);
  });

  it('a member already richer than the start purse keeps every coin', () => {
    const g = createGame({ seed: 4 } as never);
    g.state.coins = 999;
    delete (g.state.players[g.state.activeId] as { cap?: 1 }).cap;
    grantStartCapital(g.state);
    expect(g.state.coins).toBe(999);
  });
});
