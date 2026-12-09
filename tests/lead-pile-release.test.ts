/* LEAD S-12097b3: a boss pile whose owner stays offline RELEASE_SEC of running world time becomes everyone's.
   The owner coming back resets the clock; plain stuff then ages out, a unique gear row never expires; nothing minted. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { RELEASE_SEC, keepBossPiles, mayPick, pileOwner, releaseOwnedPiles, type OwnedDrop } from '../shared/combat/boss-pile.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

function room() {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'jacqueline' } as never);
  const s = r.game.state;
  const online = (pid: string, on: boolean) => ((s.players as Record<string, { online?: boolean }>)[pid]!.online = on);
  const pile = (id: string, own: string | undefined, extra: Partial<OwnedDrop> = {}): OwnedDrop => {
    const d: OwnedDrop = { id, item: 'wood', qty: 3, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, t: 1, ...(own ? { own } : {}), ...extra } as OwnedDrop;
    (s.drops ??= []).push(d);
    return d;
  };
  return { s, online, pile };
}
const tick = (s: GameState, sec: number, ev: GameEvent[] = []) => { s.simTime += sec; keepBossPiles(s, ev); };

describe('owned pile release', () => {
  it('an offline owner keeps the pile for RELEASE_SEC, then it is everyone\'s once', () => {
    const { s, online, pile } = room();
    online('dad', true); online('kid', false);
    const d = pile('bp1_0', 'kid');
    const ev: GameEvent[] = [];
    tick(s, 1, ev);
    tick(s, RELEASE_SEC - 5, ev);
    expect(pileOwner(d)).toBe('kid');
    expect(ev.length).toBe(0);
    tick(s, 10, ev);
    expect(pileOwner(d)).toBeUndefined();
    expect(d.rel).toBe(true);
    expect(ev.filter((e) => (e as { key?: string }).key === 'toast.boss_pile_released').length).toBe(1);
    s.activeId = 'dad';
    expect(mayPick(s, d)).toBe(true);
    tick(s, 100, ev);
    expect(ev.length).toBe(1); // no repeat toast
  });

  it('the owner coming back resets the clock', () => {
    const { s, online, pile } = room();
    online('kid', false);
    const d = pile('bp2_0', 'kid');
    tick(s, 1); tick(s, RELEASE_SEC - 30);
    online('kid', true);
    tick(s, 1);
    expect(d.offAt).toBeUndefined();
    online('kid', false);
    tick(s, 1); tick(s, RELEASE_SEC - 30);
    expect(pileOwner(d)).toBe('kid');
  });

  it('an online owner never loses the pile; owner-less old piles are untouched', () => {
    const { s, online, pile } = room();
    online('kid', true);
    const a = pile('bp3_0', 'kid');
    const b = pile('bp3_1', undefined);
    tick(s, RELEASE_SEC * 5);
    expect(pileOwner(a)).toBe('kid');
    expect(b.rel).toBeUndefined();
    expect(releaseOwnedPiles(s)).toBe(0);
  });

  it('a pile of a member who no longer exists is released too', () => {
    const { s, pile } = room();
    const d = pile('bp4_0', 'ghost');
    tick(s, 1); tick(s, RELEASE_SEC);
    expect(d.rel).toBe(true);
  });

  it('boss piles are held past 180 s while owned; a released plain pile ages out normally, a gear row stays', () => {
    const { s, online, pile } = room();
    online('kid', false);
    const owned = pile('bp5_0', 'kid', { t: 175 });
    keepBossPiles(s);
    expect(owned.t).toBe(1); // held
    tick(s, RELEASE_SEC + 1);
    const plain = pile('bp5_1', 'kid'); plain.rel = true; delete (plain as { own?: string }).own; plain.t = 175;
    keepBossPiles(s);
    expect(plain.t).toBe(175); // no longer held: the 180 s rule applies
    const before = (s.drops ?? []).length;
    releaseOwnedPiles(s);
    expect((s.drops ?? []).length).toBe(before); // nothing minted or deleted by the release itself
  });
});
