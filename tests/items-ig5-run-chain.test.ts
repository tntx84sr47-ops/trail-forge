/**
 * ITEMS I-G5 — «▶ Run the whole chain» and chain orders:
 *  - chainRun matches batch sizes backwards (forge 2 rods-batches → smelter 2 ingots → kiln 1 charcoal batch);
 *  - a chain order (chain: true) takes its side inputs (not made in the village: wood, scrap) for EVERY batch from the bag
 *    at start and holds them; the chain inputs (charcoal, ingots) come from my boxes there batch by batch, so a step whose
 *    feeder has not made anything yet starts waiting;
 *  - running the world drives kiln → smelter → forge with nothing carried; every item and coin is somewhere the whole way;
 *  - cancel gives back held side inputs, reserved inputs and unpaid wages.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { ensureProd, jobQuote, tickJobs } from '../shared/production.ts';
import { productionBoard } from '../shared/production-board.ts';
import { chainRun } from '../shared/production-chains.ts';
import { villageBoxTotal } from '../shared/production-chain.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 13 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === 'ridge')!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  s.inventory = s.inventory.filter((x) => x.id !== 'wood' && x.id !== 'scrap');
  addItem(s.inventory, 'wood' as never, 40);
  addItem(s.inventory, 'scrap' as never, 40);
  return r;
}
const work = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += 5) {
    s.simTime += 5;
    tickJobs(s, { events: [] });
  }
};
const ridgeChain = (s: GameState) => productionBoard(s, 'dad').chains.find((c) => c.v === 'ridge')!;

describe('I-G5 run the whole chain', () => {
  it('a chain order holds side inputs for every batch and waits for its chain inputs', () => {
    const r = room();
    const s = r.game.state;
    const q = jobQuote(s, 'smelter:ridge', 2, 'craft_ingot', { repeat: 2, chain: true });
    expect(q.ok).toBe(true);
    expect(q.inputs).toEqual({ scrap: 12 }); // 2 scrap × 2 units × 3 batches, from the bag
    expect(q.box).toEqual({ charcoal: 2 }); // per batch, from my boxes
    expect(q.wait).toBe(true);
    const L0 = ledger(s);
    expect(r.command('dad', { type: 'jobStart', site: 'smelter:ridge', units: 2, recipe: 'craft_ingot', chain: true, repeat: 2, txId: 'c1' } as never).ok).toBe(true);
    const j = ensureProd(s).jobs[0]!;
    expect(j).toMatchObject({ state: 'starved', chain: true, side: { scrap: 12 }, rep: 3, res: {} });
    expect(plainTotal(s.inventory, 'scrap' as never)).toBe(28);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]); // the scrap and the wages sit in the job
    // a chain order picks its own sources: src is refused with it
    expect(r.command('dad', { type: 'jobStart', site: 'smelter:ridge', units: 1, chain: true, src: 'box', txId: 'c2' } as never).ok).toBe(false);
    // charcoal arrives → it starts, taking one batch of scrap from what it holds
    ((ensureProd(s).box.dad ??= {})['kiln:ridge'] ??= {}).charcoal = 2;
    work(s, 5);
    expect(j.rep).toBe(2);
    expect(j.side).toEqual({ scrap: 8 });
    // cancel: held scrap + reserved inputs + unpaid wages come back
    const c0 = s.coins;
    const back = j.esc;
    const held = (j.side?.scrap ?? 0) + (j.res.scrap ?? 0);
    const s0 = plainTotal(s.inventory, 'scrap' as never);
    expect(r.command('dad', { type: 'jobCancel', id: j.id, txId: 'c3' } as never).ok).toBe(true);
    expect(s.coins).toBe(c0 + back);
    expect(plainTotal(s.inventory, 'scrap' as never)).toBe(s0 + held);
  });

  it('▶ run: kiln → smelter → forge with matched batches; the world makes rods from wood and scrap', () => {
    const r = room();
    const s = r.game.state;
    const c = ridgeChain(s);
    expect(c.mine).toBe(false);
    const plan = chainRun(s, c);
    expect(plan.ok).toBe(true);
    expect(plan.steps.map((x) => [x.site, x.units])).toEqual([
      ['kiln:ridge', 1], // 2 charcoal a batch
      ['smelter:ridge', 2], // 2 ingots: 2 charcoal + 4 scrap
      ['forge:ridge', 2], // 2 units of iron rods eat 2 ingots
    ]);
    expect(plan.bag).toEqual({ wood: 8, scrap: 16 }); // 4 batches each (1 + 3 repeats)
    const L0 = ledger(s);
    const c0 = s.coins;
    for (const [i, cmd] of plan.cmds.entries()) expect(r.command('dad', { ...cmd, txId: `run${i}` } as never).ok).toBe(true);
    expect(c0 - s.coins).toBe(plan.wage);
    const js = ensureProd(s).jobs;
    expect(js.map((j) => j.state)).toEqual(['queued', 'starved', 'starved']);
    // the chain is flowing: the waiting steps are «feeding», not alarms; nothing to fix
    const b = productionBoard(s, 'dad');
    expect(['smelter:ridge', 'forge:ridge'].map((x) => b.sites.find((y) => y.site === x)!.mine[0]!.why)).toEqual(['feeding', 'feeding']);
    expect(b.totals.blocked).toBe(0);
    expect(b.chains.find((c) => c.v === 'ridge')!.fix).toBeNull();
    work(s, 1200);
    // four rounds through the whole chain: 4 × 2 units × 2 rods
    expect(villageBoxTotal(ensureProd(s), 'dad', 'ridge', 'iron_rod')).toBe(16);
    expect(villageBoxTotal(ensureProd(s), 'dad', 'ridge', 'charcoal')).toBe(0);
    expect(villageBoxTotal(ensureProd(s), 'dad', 'ridge', 'ingot')).toBe(0);
    expect(ensureProd(s).jobs).toEqual([]);
    expect(plainTotal(s.inventory, 'wood' as never)).toBe(32);
    expect(plainTotal(s.inventory, 'scrap' as never)).toBe(24);
    expect(ledgerDiff(L0, ledger(s), { allow: ['wood', 'scrap', 'charcoal', 'ingot', 'iron_rod'] })).toEqual([]);
    // a running chain is not started twice
    expect(chainRun(s, ridgeChain(s)).steps.every((x) => !x.skip)).toBe(true); // all done: free again
  });

  it('not enough in the bag or coins → the plan says need and nothing moves', () => {
    const r = room();
    const s = r.game.state;
    s.inventory = s.inventory.filter((x) => x.id !== 'scrap');
    addItem(s.inventory, 'scrap' as never, 3);
    const plan = chainRun(s, ridgeChain(s));
    expect(plan.ok).toBe(false);
    expect(plan.reason).toBe('need');
    s.coins = 0;
    expect(chainRun(s, ridgeChain(s)).reason).toBe('need');
  });
});
