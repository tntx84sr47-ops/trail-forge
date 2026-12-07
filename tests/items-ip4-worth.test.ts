/**
 * ITEMS IP4 — workshop quote helpers + forge:
 *  - worth at the exchange uses the hub's caravan reference price (the number the exchange trades at): output − inputs −
 *    wage, from the nearest hub; null when any input or the output is not an exchange good (no guessing);
 *  - chain hints name the workshops (and villages) that make a missing input, nothing for inputs the player has;
 *  - forge: ingot → iron rods exactly once, ledger conserved apart from inputs/output; a pure view never changes state.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { caravanRefRaw, exchangeHubs } from '../shared/orderbook.ts';
import { ensureProd, jobQuote, jobView, sitesOf, tickJobs } from '../shared/production.ts';
import { chainHints, hubFor, workshopWorth } from '../shared/workshop-worth.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(v: string, items: Array<[string, number]> = []): RoomSim {
  const r = new RoomSim({ seed: 12 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const vil = s.villages.find((x) => x.id === v)!;
  r.place('dad', vil.center.x, vil.center.z);
  acc(s, 'dad').coins = 1000;
  for (const [id, n] of items) addItem(acc(s, 'dad').inventory, id as never, n);
  return r;
}

describe('IP4 worth line, chain hints, forge', () => {
  it('worth: exchange reference prices at the nearest hub; null when a good is not traded', () => {
    const s = room('forest', [['wood', 40]]).game.state;
    const q = jobQuote(s, 'kiln:forest', 5);
    const w = workshopWorth(s, 'kiln:forest', 5, q.wage)!;
    expect(w).toBeTruthy();
    expect(exchangeHubs(s)).toContain(w.hub);
    expect(w.hub).toBe(hubFor(s, 'forest'));
    expect(w.inputs).toBe(Math.round(caravanRefRaw(s, w.hub, 'wood')! * 2 * 5));
    expect(w.output).toBe(Math.round(caravanRefRaw(s, w.hub, 'charcoal')! * 2 * 5));
    expect(Math.abs(w.net - (w.output - w.inputs - q.wage))).toBeLessThanOrEqual(1);
    // iron rods are not an exchange good: no line rather than a guess (IP5 put flour / bread / brick / scrap on the book)
    expect(workshopWorth(s, 'forge:ridge', 5, 1)).toBeNull();
    expect(workshopWorth(s, 'mill:meadow', 5, 1)).not.toBeNull();
    expect(workshopWorth(s, 'nowhere:forest', 5, 1)).toBeNull();
  });

  it('chain hints: a missing input names the workshops that make it and where', () => {
    const s = room('meadow').game.state;
    const q = jobQuote(s, 'bakery:meadow', 3);
    expect(q.reason).toBe('need');
    const h = chainHints(s, q.inputs, q.have);
    expect(h).toEqual([{ item: 'flour', from: [{ kind: 'mill', villages: expect.arrayContaining(['meadow', 'lakeside']) }] }]);
    const s2 = room('ridge', [['scrap', 10]]).game.state;
    const q2 = jobQuote(s2, 'smelter:ridge', 5);
    const h2 = chainHints(s2, q2.inputs, q2.have);
    expect(h2.map((x) => x.item)).toEqual(['charcoal']); // scrap is there
    expect(h2[0]!.from[0]).toMatchObject({ kind: 'kiln' });
    // a raw good no workshop makes: listed with no workshops (UI says gather or buy)
    const s3 = room('forest').game.state;
    const q3 = jobQuote(s3, 'tannery:forest', 50);
    expect(chainHints(s3, q3.inputs, q3.have)).toEqual([{ item: 'hide', from: [] }]);
  });

  it('forge: ingot → iron rods exactly once; views do not change state', () => {
    const r = room('ridge', [['ingot', 10]]);
    const s = r.game.state;
    expect(sitesOf(s)).toContain('forge:ridge');
    expect(sitesOf(s)).not.toContain('forge:meadow');
    const l0 = ledger(s);
    const snap = JSON.stringify(s.market ?? null);
    workshopWorth(s, 'forge:ridge', 4, 2);
    chainHints(s, { ingot: 99 }, { ingot: 10 });
    expect(JSON.stringify(s.market ?? null)).toBe(snap);
    const i0 = itemQty(s.inventory, 'ingot' as never);
    expect(r.command('dad', { type: 'jobStart', site: 'forge:ridge', units: 4, txId: 'ip4-f1' } as never).ok).toBe(true);
    expect(itemQty(s.inventory, 'ingot' as never)).toBe(i0 - 4);
    for (let t = 0; t < 600; t += 10) {
      s.simTime += 10;
      tickJobs(s, { events: [] });
    }
    expect(ensureProd(s).jobs).toHaveLength(0);
    expect(jobView(s, 'dad', 'forge:ridge').box).toEqual({ iron_rod: 8 });
    r.command('dad', { type: 'jobClaim', site: 'forge:ridge', txId: 'ip4-c1' } as never);
    expect(itemQty(s.inventory, 'iron_rod' as never)).toBeGreaterThanOrEqual(8);
    expect(ledgerDiff(l0, ledger(s), { allow: ['ingot', 'iron_rod'] })).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });
});
