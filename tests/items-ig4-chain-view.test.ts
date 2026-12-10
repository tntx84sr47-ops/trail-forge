/**
 * ITEMS I-G4 — chain view on the production board: inside one village the workshops whose output feeds the next one
 * (charcoal kiln → smelter → forge; mill → bakery) form a chain, built from data. A chain shows only when I take part
 * (a job or a box of mine along it); each link says what I have in my boxes there vs what the next batch eats, and the
 * feeder of the first link a standing order waits on is marked as the fix. Read model: nothing moves.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { ensureProd, tickJobs } from '../shared/production.ts';
import { productionBoard } from '../shared/production-board.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

function room(village: string): RoomSim {
  const r = new RoomSim({ seed: 11 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === village) ?? s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  return r;
}
const box = (s: GameState, site: string, item: string, n: number) => (((ensureProd(s).box.dad ??= {})[site] ??= {})[item] = n);

describe('I-G4 chain view', () => {
  it('no part in a chain → no chain; a box of mine along it → kiln → smelter → forge at Ridge', () => {
    const r = room('ridge');
    const s = r.game.state;
    const idle = productionBoard(s, 'dad').chains;
    expect(idle.filter((c) => c.mine)).toEqual([]); // no part in any chain …
    expect(idle.map((c) => c.v)).toEqual(['ridge']); // … but the chain of the village I stand in is listed (I-G5: start it)
    box(s, 'kiln:ridge', 'charcoal', 4);
    const ch = productionBoard(s, 'dad').chains;
    expect(ch).toHaveLength(1);
    expect(ch[0]!.v).toBe('ridge');
    expect(ch[0]!.steps.map((x) => x.kind)).toEqual(['kiln', 'smelter', 'forge']);
    expect(ch[0]!.links.map((l) => [l.item, l.have])).toEqual([
      ['charcoal', 4],
      ['ingot', 0],
    ]);
    expect(ch[0]!.fix).toBeNull();
    expect(ch[0]!.mine).toBe(true);
    expect(ch[0]!.steps.every((x) => x.near)).toBe(true);
  });

  it('a forge standing order waiting for ingots marks the smelter as the fix; reading moves nothing', () => {
    const r = room('ridge');
    const s = r.game.state;
    box(s, 'smelter:ridge', 'ingot', 2);
    expect(r.command('dad', { type: 'jobStart', site: 'forge:ridge', units: 2, recipe: 'craft_iron_sheet', src: 'box', repeat: 2, txId: 'g1' } as never).ok).toBe(false); // 2 sheets need 4 ingots
    expect(r.command('dad', { type: 'jobStart', site: 'forge:ridge', units: 1, recipe: 'craft_iron_sheet', src: 'box', repeat: 2, txId: 'g2' } as never).ok).toBe(true);
    for (let t = 0; t < 120; t += 5) {
      s.simTime += 5;
      tickJobs(s, { events: [] });
    }
    const L0 = ledger(s);
    const ch = productionBoard(s, 'dad').chains[0]!;
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(ch.steps.map((x) => x.kind)).toEqual(['kiln', 'smelter', 'forge']);
    const forge = ch.steps[2]!;
    expect(forge.recipe).toBe('craft_iron_sheet');
    expect(forge.job?.why).toBe('inputs');
    expect(ch.links[1]).toMatchObject({ item: 'ingot', have: 0, need: 2, short: true });
    expect(ch.fix).toBe(1); // start the smelter
  });

  it('mill → bakery is a chain too (Lakeside), and each village has its own', () => {
    const r = room('lakeside');
    const s = r.game.state;
    box(s, 'mill:lakeside', 'flour', 6);
    box(s, 'kiln:forest', 'charcoal', 1);
    const ch = productionBoard(s, 'dad').chains;
    const lake = ch.find((c) => c.v === 'lakeside')!;
    expect(lake.steps.map((x) => x.kind)).toEqual(['mill', 'bakery']);
    expect(lake.links[0]).toMatchObject({ item: 'flour', have: 6, need: 2 });
    expect(ch.find((c) => c.v === 'forest')!.steps.map((x) => x.kind)).toEqual(['kiln', 'smelter', 'forge']);
    expect(ch.find((c) => c.v === 'forest')!.steps.some((x) => x.near)).toBe(false);
    expect(ch.map((c) => c.v).sort()).toEqual(['forest', 'lakeside']); // far chains only when mine
  });
});
