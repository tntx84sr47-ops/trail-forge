/**
 * ITEMS IQ2 stage 2: tool upgrades. Before: the core counted materials over every bag row but took them from the first
 * plain row only, and raised the level anyway — split stacks gave a free upgrade; no screen sent the command. Now: an
 * all-or-nothing take over plain rows, a workbench from level 3, and costs from level 3 up in processed parts.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { WEIGHT_TABLE } from '../shared/weight.ts';
import { plainTotal } from '../shared/inventory.ts';
import { upgradeQuote } from '../shared/tool-upgrade.ts';
import { benchInReach } from '../shared/repair.ts';

const BALANCE = JSON.parse(readFileSync('data/balance.json', 'utf8')) as unknown;
const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const fresh = () => {
  const g = createGame({ seed: 9, mapId: 'moontrail' } as never);
  g.tick(0.05);
  return g;
};
const bench = (g: ReturnType<typeof fresh>) => {
  const p = g.state.player.position;
  g.state.builds.push({ id: 'workbench', x: p.x + 1.5, z: p.z + 1.5, y: p.y } as never);
};

describe('IQ2 stage 2: tool upgrades', () => {
  it('no free upgrade: materials split over two rows are counted AND taken in full, or nothing happens', () => {
    const g = fresh();
    const s = g.state;
    s.inventory = [{ id: 'wood', qty: 12 }, { id: 'stone', qty: 4 }, { id: 'wood', qty: 12 }, { id: 'stone', qty: 4 }] as never;
    // 24 wood, 8 stone: one stone short of 20/10 → refused, nothing taken
    expect(g.command({ type: 'upgradeTool', tool: 'axe' } as never)).toBe(false);
    expect(s.toolLevels.axe ?? 1).toBe(1);
    expect(plainTotal(s.inventory, 'wood')).toBe(24);
    s.inventory.push({ id: 'stone', qty: 2 } as never);
    expect(g.command({ type: 'upgradeTool', tool: 'axe' } as never)).toBe(true);
    expect(s.toolLevels.axe).toBe(2);
    expect(plainTotal(s.inventory, 'wood')).toBe(4);
    expect(plainTotal(s.inventory, 'stone')).toBe(0);
  });

  it('from level 3 a working workbench must be in reach', () => {
    const g = fresh();
    const s = g.state;
    s.toolLevels.pick = 2 as never;
    s.inventory = [{ id: 'plank', qty: 6 }, { id: 'stone', qty: 10 }, { id: 'iron_rod', qty: 2 }, { id: 'strap', qty: 2 }, { id: 'resin', qty: 1 }] as never;
    s.builds = s.builds.filter((b) => !['workbench', 'workbench_2', 'workbench_3'].includes(b.id));
    expect(upgradeQuote(s, 'pick', benchInReach)!.benchOk).toBe(false);
    expect(g.command({ type: 'upgradeTool', tool: 'pick' } as never)).toBe(false);
    expect(s.toolLevels.pick).toBe(2);
    expect(plainTotal(s.inventory, 'iron_rod')).toBe(2);
    bench(g);
    expect(g.command({ type: 'upgradeTool', tool: 'pick' } as never)).toBe(true);
    expect(s.toolLevels.pick).toBe(3);
    expect(s.inventory.filter((r) => r.qty > 0).length).toBe(0);
  });

  it('top level refuses; non-tools refuse', () => {
    const g = fresh();
    g.state.toolLevels.sickle = 5 as never;
    expect(upgradeQuote(g.state, 'sickle', benchInReach)).toBeNull();
    expect(g.command({ type: 'upgradeTool', tool: 'sickle' } as never)).toBe(false);
    expect(g.command({ type: 'upgradeTool', tool: 'hammer' } as never)).toBe(false);
  });

  it('levels 3+ cost processed parts (rod, sheet, rivets, strap, resin, waxed leather), not piles of raw stone/scrap', () => {
    const costs = (BALANCE as unknown as { gather: { toolUpgradeCost: (Record<string, number> | null)[] } }).gather.toolUpgradeCost;
    for (const lv of [2, 3, 4]) {
      const c = costs[lv]!;
      expect(c.iron_rod, `level ${lv + 1}`).toBeGreaterThan(0);
      expect(c.scrap ?? 0).toBe(0);
    }
    expect(costs[3]!.iron_sheet).toBeGreaterThan(0);
    expect(costs[4]!.waxed_leather).toBeGreaterThan(0);
  });

  it('iron rod and sheet: recipe, weight, RU/EN, icon, used by something, and no craft-and-sell loop', async () => {
    const { baseValueOf } = await import('../shared/economy.ts');
    const costs = JSON.stringify((BALANCE as unknown as { gather: unknown }).gather);
    for (const id of ['iron_rod', 'iron_sheet']) {
      expect(id in ITEMS, id).toBe(true);
      const r = RECIPES.find((x) => x.output === id)!;
      expect(r.meta!.station).toBe('furnace');
      expect(WEIGHT_TABLE[id]).toBeGreaterThan(0);
      for (const d of [en, ru]) for (const k of [`item.${id}`, `craft.desc.${id}`]) expect(d[k], k).toBeTruthy();
      expect(existsSync(`client/public/icons/${id}.svg`)).toBe(true);
      expect(costs.includes(id), `${id} used`).toBe(true);
      const input = Object.entries(r.cost).reduce((a, [k, n]) => a + baseValueOf(k) * (n ?? 0), 0);
      const out = baseValueOf(id) * r.qty;
      expect(out).toBeGreaterThanOrEqual(input * 0.9);
      expect(out).toBeLessThanOrEqual(input * 1.25);
    }
  });
});
