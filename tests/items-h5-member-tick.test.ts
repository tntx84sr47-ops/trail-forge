/**
 * ITEMS I-H5: the per-second items upkeep (shared/repair.ts itemsTick) runs once per room member, and its runtime (the
 * one-second timer, the last position for distance ridden, the load band) is per member. Before, it was one record per
 * world: with two members the second always fell on the same member, so the other member's plain gear never became
 * instances (the server refused an exchange offer of a uid the client had minted on its own), and the "distance ridden"
 * was measured between two different players' positions (a standing rider's saddle wore out).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { plainDurables } from '../shared/invariants.ts';
import { itemMax } from '../shared/repair.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const bag = (s: GameState, id: string): InvStack[] => (id === s.activeId ? s.inventory : s.slices[id]!.inventory!);
/** RoomSim.advance takes at most 0.5 s per call */
const run = (r: RoomSim, sec: number) => { for (let t = 0; t < sec; t += 0.5) r.advance(0.5); };
function room() {
  const r = new RoomSim({ seed: 42, worldV: 2 });
  expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('kid', { profile: 'child', char: 'hero' })).toBe(true);
  run(r, 1.5);
  return r;
}

describe('I-H5: items upkeep per room member', () => {
  for (const who of ['dad', 'kid']) {
    it(`a plain pick given to ${who} later becomes an instance within a second and a half (either member)`, () => {
      const r = room();
      for (let k = 0; k < 3; k++) {
        bag(r.game.state, who).push({ id: 'pick', qty: 1 } as InvStack);
        run(r, 1.5);
        expect(plainDurables(r.game.state)).toEqual([]);
      }
      const picks = bag(r.game.state, who).filter((x) => x.id === 'pick');
      expect(picks).toHaveLength(3);
      expect(picks.every((x) => x.uid && x.dur === itemMax('pick', 0))).toBe(true);
    });
  }

  it("a mounted rider who stands still does not wear the saddle while another member stands nearby", () => {
    const r = room();
    const s = r.game.state;
    const host = s.activeId;
    const other = host === 'dad' ? 'kid' : 'dad';
    s.inventory.push({ id: 'saddle', qty: 1, g: 0, dur: itemMax('saddle', 0), uid: 'h5-saddle' } as InvStack);
    s.player.mounted = true;
    const op = (s.slices[other] as unknown as { player: { position: { x: number; z: number } } }).player.position;
    op.x = s.player.position.x + 6;
    op.z = s.player.position.z;
    run(r, 5);
    const st = r.game.state;
    const saddle = bag(st, host).find((x) => x.uid === 'h5-saddle')!;
    expect(saddle.dur).toBe(itemMax('saddle', 0));
  });
});
