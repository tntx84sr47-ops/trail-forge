/* COMBAT C-A2 — device tiers: LITE (touch-only phone) never in PvP, never a PvP target; enforced by the room. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { isPvpRoom, pvpTarget, tierOf, tierOfPlayer } from '../shared/combat/tiers.ts';
import { canHurtPlayer } from '../shared/combat/hardcore.ts';
import { deviceTier } from '../client/src/combat/device-tier.ts';

describe('C-A2 device tiers', () => {
  it('only an explicit "full" hello is FULL; old / unknown clients are LITE (never PvP by accident)', () => {
    expect(tierOf('full')).toBe('full');
    for (const v of ['lite', undefined, null, 'FULL', 1, {}]) expect(tierOf(v)).toBe('lite');
    expect(deviceTier()).toBe('lite'); // no DOM: the safe side
  });

  it('a PvP room refuses LITE players — a child phone next to a Hardcore PvP fight never gets in', () => {
    const r = new RoomSim({ seed: 7, hardcore: true, pvp: true });
    expect(isPvpRoom(r.game.state)).toBe(true);
    expect(r.join('dad', { profile: 'adult', char: 'hero', tier: 'full' })).toBe(true);
    expect(r.join('kidphone', { profile: 'child', char: 'jacqueline', tier: 'lite' })).toBe(false);
    expect(r.join('oldclient', { profile: 'adult', char: 'hero' })).toBe(false); // no tier sent = LITE
    expect(Object.keys(r.game.state.players)).toEqual(['dad']);
    expect(pvpTarget(r.game.state, 'dad')).toBe(true);
    expect(canHurtPlayer('x', 'dad')).toBe(false); // PvP formulas are still not live
  });

  it('Hardcore PvE and Family rooms take LITE phones; a LITE member is never a PvP target', () => {
    const hc = new RoomSim({ seed: 7, hardcore: true });
    expect(hc.join('dad', { profile: 'adult', char: 'hero', tier: 'lite' })).toBe(true); // the owner's iPhone
    expect(tierOfPlayer(hc.game.state, 'dad')).toBe('lite');
    expect(pvpTarget(hc.game.state, 'dad')).toBe(false);
    const fam = new RoomSim({ seed: 7 });
    expect(fam.join('ann', { profile: 'adult', char: 'hero', tier: 'full' })).toBe(true);
    expect(fam.join('kid', { profile: 'child', char: 'jacqueline', tier: 'lite' })).toBe(true);
    expect(pvpTarget(fam.game.state, 'ann')).toBe(false); // not a PvP room
    expect(pvpTarget(fam.game.state, 'kid')).toBe(false);
  });

  it('the tier survives a room restart from its save, and a replayed log joins with the same tier', () => {
    const r = new RoomSim({ seed: 7, record: true });
    r.join('ann', { profile: 'adult', char: 'hero', tier: 'full' });
    r.join('kid', { profile: 'child', char: 'jacqueline', tier: 'lite' });
    const again = new RoomSim({ seed: 7, save: r.save() });
    again.join('kid', { profile: 'child', char: 'jacqueline', tier: 'lite' });
    expect(tierOfPlayer(again.game.state, 'kid')).toBe('lite');
    const log = (r as unknown as { log: { entries: { k: string; tier?: string }[] } }).log;
    expect(log.entries.filter((e) => e.k === 'join').map((e) => e.tier)).toEqual(['full', 'lite']);
  });
});
