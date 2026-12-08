import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { bondInfo, bondGain, bondTick, bondDashExtra, bondCdCut, BOND_M_PER_XP, LIVE_SKILLS } from '../shared/horse-bond.ts';
import { startHorseDash, AA_HORSE, riddenHorse } from '../shared/horse-aa.ts';
import { gearTick } from '../shared/horse-gear-play.ts';
import type { GameEvent } from '../shared/types.ts';

// HORSE-2 stage 4a (LEAD-2): bond grows by riding, two skills act (long dash, quicker dash), nothing can be lost.
function setup() {
  const g = createGame({ seed: 11 });
  const h = g.state.horses[0]!;
  h.tamed = true; (h as { summoned?: boolean }).summoned = true;
  const p = g.state.player.position; h.x = p.x + 1.5; h.z = p.z; h.y = p.y;
  g.state.player.mounted = true; h.mounted = true;
  return { g, h };
}

describe('HORSE-2 bond', () => {
  it('levels at 0 / 300 / 900 / 2000 and lists the skills of the level', () => {
    const { h } = setup();
    expect(bondInfo(h)).toMatchObject({ level: 1, from: 0, to: 300, skills: ['call', 'follow'] });
    (h as { bondXp?: number }).bondXp = 300;
    expect(bondInfo(h)).toMatchObject({ level: 2, from: 300, to: 900 });
    expect(bondInfo(h).skills).toContain('sprint_plus');
    (h as { bondXp?: number }).bondXp = 2000;
    expect(bondInfo(h)).toMatchObject({ level: 4, to: null, next: [] });
  });
  it('only real metres ridden count; a teleport or a call does not; a level-up gives one toast', () => {
    const { h } = setup();
    const ev: GameEvent[] = [];
    bondTick(h, ev);
    for (let i = 0; i < 5; i++) { h.x += BOND_M_PER_XP; bondTick(h, ev); }
    expect(bondInfo(h).xp).toBe(5);
    h.x += 500; bondTick(h, ev); // teleport
    expect(bondInfo(h).xp).toBe(5);
    (h as { bondXp?: number }).bondXp = 298;
    for (let i = 0; i < 3; i++) { h.x += BOND_M_PER_XP; bondTick(h, ev); }
    expect(bondInfo(h).level).toBe(2);
    expect(ev.filter((e) => (e as { key?: string }).key === 'toast.horse_bond_up')).toHaveLength(1);
  });
  it('bond never goes down and bondGain ignores negatives', () => {
    const { h } = setup();
    bondGain(h, 50); bondGain(h, -40); bondGain(h, NaN as never);
    expect(bondInfo(h).xp).toBe(50);
  });
  it('gearTick feeds the bond even with no gear on the horse', () => {
    const { g, h } = setup();
    const ev: GameEvent[] = [];
    expect(riddenHorse(g.state)?.id).toBe(h.id);
    gearTick(g.state, ev);
    for (let i = 0; i < 4; i++) { h.x += BOND_M_PER_XP; gearTick(g.state, ev); }
    expect(bondInfo(h).xp).toBe(4);
  });
  it('sprint_plus lengthens the dash by 1 s, instant_accel cuts the cooldown by 5 s; bond 1 changes nothing', () => {
    const { g, h } = setup();
    expect(bondDashExtra(h)).toBe(0); expect(bondCdCut(h)).toBe(0);
    expect(startHorseDash(g.state)).toBe(true);
    expect(h.dashT).toBe(AA_HORSE.dashSec); expect(h.dashCd).toBe(AA_HORSE.dashCd);
    h.dashCd = 0; h.stamina = 100;
    (h as { bondXp?: number }).bondXp = 300;
    expect(startHorseDash(g.state)).toBe(true);
    expect(h.dashT).toBe(AA_HORSE.dashSec + 1); expect(h.dashCd).toBe(AA_HORSE.dashCd);
    h.dashCd = 0; h.stamina = 100;
    (h as { bondXp?: number }).bondXp = 2000;
    expect(startHorseDash(g.state)).toBe(true);
    expect(h.dashT).toBe(AA_HORSE.dashSec + 1); expect(h.dashCd).toBe(AA_HORSE.dashCd - 5);
  });
  it('lists exactly the two skills that act today', () => {
    expect([...LIVE_SKILLS]).toEqual(['sprint_plus', 'instant_accel']);
  });
});
