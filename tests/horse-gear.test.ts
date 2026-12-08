import { describe, it, expect } from 'vitest';
import { GEAR_SLOTS, HORSE_GEAR, gearBonus, gearDiff, gearForLegacy, bondLevel, bondSkills, horseStats, personalRoll, PIECE_CAP, TOTAL_CAP } from '../shared/horse-gear.ts';

// HORSE-2 stage 1 (LEAD-2, owner 2026-12-07): BDO + RDR2 tack in 8 slots, bounded maths, nothing lost.
describe('HORSE-2 gear model', () => {
  it('8 slots, every slot has gear from the work and trail sets, ids are unique', () => {
    expect(GEAR_SLOTS).toEqual(['saddle', 'stirrups', 'horseshoes', 'bridle', 'blanket', 'saddlebags', 'barding', 'head']);
    for (const s of GEAR_SLOTS) {
      const sets = Object.values(HORSE_GEAR).filter((g) => g.slot === s).map((g) => g.set);
      expect(sets, s).toContain('work');
      expect(sets, s).toContain('trail');
    }
  });
  it('the four items that exist in saves map to HORSE-2 gear (nothing lost)', () => {
    expect(gearForLegacy('saddle')).toBe('trail_saddle');
    expect(gearForLegacy('pack_saddle')).toBe('canvas_saddlebags');
    expect(gearForLegacy('horse_blanket')).toBe('wool_blanket');
    expect(gearForLegacy('horseshoe')).toBeNull(); // horseshoe stays a material; iron_shoes is its own item (stage 2)
  });
  it('grade raises a piece up to the cap; broken gives nothing; a wrong slot gives nothing', () => {
    const std = gearBonus({ saddle: { id: 'trail_saddle', grade: 0 } }).stamina;
    const leg = gearBonus({ saddle: { id: 'trail_saddle', grade: 4 } }).stamina;
    expect(leg).toBeGreaterThan(std);
    expect(leg).toBeLessThanOrEqual(PIECE_CAP + 1e-9);
    expect(gearBonus({ saddle: { id: 'trail_saddle', cond: 0, max: 100 } }).stamina).toBe(0);
    expect(gearBonus({ head: { id: 'trail_saddle' } }).stamina).toBe(0);
    expect(gearBonus({ saddle: { id: 'trail_saddle', cond: 50, max: 100 } }).stamina).toBeCloseTo(std / 2, 6);
  });
  it('a full Legendary set never adds more than the total cap to any stat', () => {
    const worn = Object.fromEntries(GEAR_SLOTS.map((s) => [s, { id: Object.values(HORSE_GEAR).find((g) => g.slot === s && g.set === 'trail')!.id, grade: 4 as const }]));
    const b = gearBonus(worn);
    for (const v of Object.values(b)) expect(v).toBeLessThanOrEqual(TOTAL_CAP + 1e-9);
  });
  it('bond 1..4 unlocks skills in order (RDR2 bonding → BDO skills)', () => {
    expect(bondLevel(0)).toBe(1);
    expect(bondLevel(950)).toBe(3);
    expect(bondSkills(0)).toEqual(['call', 'follow']);
    expect(bondSkills(5000)).toEqual(expect.arrayContaining(['skid_stop', 'drift_turn', 'rear', 'instant_accel', 'piaffe']));
  });
  it('personal roll is stable per horse and within ±5 %', () => {
    const a = personalRoll('horse_1'), b = personalRoll('horse_1'), c = personalRoll('horse_2');
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    for (const v of Object.values(a)) expect(Math.abs(v)).toBeLessThanOrEqual(0.05 + 1e-9);
  });
  it('class, bond and gear multiply; a race horse is faster, a work horse carries more', () => {
    const race = horseStats({ id: 'x', cls: 'race' }), work = horseStats({ id: 'x', cls: 'work' });
    expect(race.speed).toBeGreaterThan(work.speed);
    expect(work.carry).toBeGreaterThan(race.carry);
    const bonded = horseStats({ id: 'x', bondXp: 2000 });
    expect(bonded.turn).toBeGreaterThan(horseStats({ id: 'x' }).turn);
  });
  it('gearDiff shows what a piece changes before you put it on', () => {
    const d = gearDiff({ bridle: { id: 'rope_halter' } }, { id: 'leather_bridle' });
    expect(d.turn).toBeCloseTo(0.05, 6);
  });
});
