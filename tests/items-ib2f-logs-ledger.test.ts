/**
 * ITEMS I-B2f — WORLD W-C1 felled logs hold wood until picked up or turned into a wood pile at the cap. The ITEMS ledger
 * (shared/invariants.ts) now counts that wood where it lies, so in the real game loop picking a log up and the cap overflow
 * are pure moves for wood (the world tick around them only adds village production, hundredths of a unit) — nothing minted, nothing lost — and the invariant checker stays clean.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { checkInvariants, ledger } from '../shared/invariants.ts';

// WORLD fix (main red after W-C2a): builders now really build, so a tick can move village stock into a building
// project (`project.delivered`, not in the ledger). That is a move, not a loss: count it as held here.
type Held = { units: Record<string, number | undefined> };
const held = (s: ReturnType<typeof createGame>['state']): Held => {
  const l = ledger(s);
  const paid = (s.villages ?? []).reduce((a, v) => a + (v.project?.delivered?.wood ?? 0), 0);
  return { units: { ...l.units, wood: (l.units.wood ?? 0) + paid } };
};
const woodDelta = (a: Held, b: Held) => Math.abs((b.units.wood ?? 0) - (a.units.wood ?? 0));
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
    const before = held(s);
    s.player.position.x = log.x;
    s.player.position.z = log.z;
    g.command({ type: 'action' });
    g.tick(0.05);
    expect(s.logs!.some((l) => l.id === 'lg-ib2f')).toBe(false);
    expect(woodDelta(before, held(s))).toBeLessThan(0.1); // villages produce a few hundredths per tick; a log is 3 wood
    expect(checkInvariants(s)).toEqual([]);
  });

  it('logs beyond the cap become wood piles: the ledger is unchanged', () => {
    const g = gameWithLog();
    const s = g.state;
    const p = s.player.position;
    for (let i = 0; i < LOG_PHYS.maxLogs; i++) fellTree(s.logs!, `lg-cap-${i}`, { id: `t${i}`, x: p.x + 40 + i * 6, y: g.heightAt(p.x + 40 + i * 6, p.z + 30), z: p.z + 30 }, p.x, p.z);
    const before = held(s);
    g.tick(0.05);
    expect(s.logs!.length).toBe(LOG_PHYS.maxLogs);
    expect(woodDelta(before, held(s))).toBeLessThan(0.1); // villages produce a few hundredths per tick; a log is 3 wood
  });
});
