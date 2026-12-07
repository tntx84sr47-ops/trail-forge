/**
 * ITEMS bug fix (COMBAT report 2026-12-06): in a room only the host (the active slot on the server) picked up ground
 * drops. Now every online member picks up what lies at their own feet, into their own bag; a pile is taken once;
 * an offline member picks up nothing.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { acct } from '../shared/market.ts';
import { checkInvariants } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

const stones = (s: GameState, pid: string) => acct(s, pid)!.inventory.filter((r) => r.id === 'stone' && !r.uid && r.g === undefined).reduce((a, r) => a + r.qty, 0);
const drop = (s: GameState, id: string, x: number, z: number, extra: Record<string, unknown> = {}) =>
  (s.drops ??= []).push({ id, item: 'stone', qty: 3, x, y: 0, z, t: 1, ...extra } as never);

function room() {
  const r = new RoomSim({ seed: 3 });
  r.join('ann', { profile: 'adult', char: 'hero' });
  r.join('max', { profile: 'child', char: 'jacqueline' });
  r.place('ann', 0, 0);
  r.place('max', 50, 50);
  return r;
}
const pos = (s: GameState, pid: string) => (pid === s.activeId ? s.player.position : acct(s, pid)!.player.position);

describe('room ground-drop pickup', () => {
  it("the guest picks up a pile at the guest's feet (COMBAT probe); the host does not get it", () => {
    const r = room();
    const s = r.game.state;
    const p = pos(s, 'max');
    const m0 = stones(s, 'max');
    const a0 = stones(s, 'ann');
    drop(s, 'dmax', p.x, p.z);
    r.advance(1);
    expect(s.drops?.some((d) => (d as { id: string }).id === 'dmax')).toBe(false);
    expect(stones(s, 'max')).toBe(m0 + 3);
    expect(stones(s, 'ann')).toBe(a0);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('two members on the same pile: it is taken once', () => {
    const r = room();
    const s = r.game.state;
    r.place('max', 0, 0);
    const p = pos(s, 'ann');
    const t0 = stones(s, 'ann') + stones(s, 'max');
    drop(s, 'dboth', p.x, p.z);
    r.advance(1);
    expect(stones(s, 'ann') + stones(s, 'max')).toBe(t0 + 3);
    expect(s.drops?.some((d) => (d as { id: string }).id === 'dboth')).toBe(false);
  });

  it('an offline member picks up nothing (the pile stays)', () => {
    const r = room();
    const s = r.game.state;
    r.leave?.('max');
    if (s.players.max) s.players.max.online = false;
    const p = pos(s, 'max');
    const m0 = stones(s, 'max');
    drop(s, 'doff', p.x, p.z);
    r.advance(1);
    expect(stones(s, 'max')).toBe(m0);
    expect(s.drops?.some((d) => (d as { id: string }).id === 'doff')).toBe(true);
  });
});
