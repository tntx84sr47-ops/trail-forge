/**
 * ITEMS I-B2f — WORLD W-C1 felled logs hold wood until picked up or turned into a wood pile at the cap. The ITEMS ledger
 * (shared/invariants.ts) now counts that wood where it lies, so in the real game loop picking a log up and the cap overflow
 * (and, since I-B2g, village builders paying stock into a project, which WORLD W-C2a made real) are pure moves for wood (the world tick around them only adds village production, hundredths of a unit) — nothing minted, nothing lost — and the invariant checker stays clean.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { checkInvariants, ledger } from '../shared/invariants.ts';

const woodDelta = (a: ReturnType<typeof ledger>, b: ReturnType<typeof ledger>) => Math.abs((b.units.wood ?? 0) - (a.units.wood ?? 0));
import { fellTree, LOG_PHYS } from '../shared/world/logs.ts';

function gameWithLog() {
  const g = createGame({ seed: 11 });
  const s = g.state;
  const p = s.player.position;
  const tree = { id: 'ib2f-tree', x: p.x + 3, y: g.heightAt(p.x + 3, p.z), z: p.z };
  fellTree((s.logs ??= []), 'lg-ib2f', tree, p.x, p.z);
  for (let i = 0; i < 80; i++) g.tick(0.05); // falls and comes to rest
  return g;
}

describe('I-B2f felled logs in the ledger', () => {
  it('a lying log counts as wood; picking it up moves it into the bag (no mint, no loss)', () => {
    const g = gameWithLog();
    const s = g.state;
    const log = s.logs!.find((l) => l.id === 'lg-ib2f')!;
    expect(log.phase).not.toBe('fall');
    const before = ledger(s);
    s.player.position.x = log.x;
    s.player.position.z = log.z;
    g.command({ type: 'action' });
    g.tick(0.05);
    expect(s.logs!.some((l) => l.id === 'lg-ib2f')).toBe(false);
    expect(woodDelta(before, ledger(s))).toBeLessThan(0.1); // villages produce a few hundredths per tick; a log is 3 wood
    expect(checkInvariants(s)).toEqual([]);
  });

  it('logs beyond the cap become wood piles: the ledger is unchanged', () => {
    const g = gameWithLog();
    const s = g.state;
    const p = s.player.position;
    for (let i = 0; i < LOG_PHYS.maxLogs; i++) fellTree(s.logs!, `lg-cap-${i}`, { id: `t${i}`, x: p.x + 40 + i * 6, y: g.heightAt(p.x + 40 + i * 6, p.z + 30), z: p.z + 30 }, p.x, p.z);
    const before = ledger(s);
    g.tick(0.05);
    expect(s.logs!.length).toBe(LOG_PHYS.maxLogs);
    expect(woodDelta(before, ledger(s))).toBeLessThan(0.1); // villages produce a few hundredths per tick; a log is 3 wood
  });
});

describe('I-B2g village building projects in the ledger', () => {
  it('paying stock into a project is a move (ledger unchanged); building the stage is the only change (the sink)', () => {
    const g = createGame({ seed: 11 });
    const s = g.state;
    const v = s.villages.find((x) => (x.stock.wood ?? 0) >= 10)!;
    v.project = v.project ?? ({ type: 'house', buildingId: 'ib2g', need: { wood: 10 }, delivered: { wood: 0, stone: 0, fiber: 0 } } as never);
    const before = ledger(s);
    v.stock.wood -= 10;
    (v.project!.delivered as Record<string, number>).wood = ((v.project!.delivered as Record<string, number>).wood ?? 0) + 10;
    expect(woodDelta(before, ledger(s))).toBe(0);
    (v.project!.delivered as Record<string, number>).wood -= 10; // the stage is built: materials consumed
    expect((before.units.wood ?? 0) - (ledger(s).units.wood ?? 0)).toBe(10);
  });
});
