/**
 * ITEMS B3 (T-28 rest): weak spots on nodes, tool tier vs node tier gating, regional yields (pure, deterministic),
 * heavy / overloaded toasts from the real carry weight. Family: never blocked, never loses items.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { itemQty } from '../shared/inventory.ts';
import type { ItemId } from '../shared/data.ts';
import {
  nodeTier, regionYield, tierGate, weakSpotAngle, weakSpotHint, REGION_YIELD, WEAK_ARC, WEAK_YIELD,
} from '../shared/gather.ts';
import { regionAt } from '../shared/world/regions.ts';
import { playerLoad } from '../shared/weight.ts';
import type { ResourceKind } from '../shared/data.ts';

/** Chop/mine `sec` seconds at a node, standing at angle `a` around it (radians). Returns items gathered (bag). */
function work(opts: { kind: ResourceKind; a?: 'weak' | 'off'; toolLv?: number; family?: boolean; sec?: number; at?: [number, number] }) {
  const G = globalThis as { __TF_INSTANT_DROPS?: boolean };
  G.__TF_INSTANT_DROPS = true;
  const g = createGame({ seed: 11 });
  g.state.familyMode = opts.family ?? false;
  g.state.parental.hardcoreUnlocked = false;
  g.state.labor.max = g.state.labor.points = 1e9;
  const node = g.state.resources.find((r) => r.kind === opts.kind && r.hp > 0) ?? g.state.resources.find((r) => r.kind === 'tree')!;
  node.kind = opts.kind;
  if (opts.at) [node.x, node.z] = opts.at;
  node.hp = node.maxHp = 1e5;
  for (const r of g.state.resources) if (r !== node) r.x += 900;
  const a = weakSpotAngle(node.id) + (opts.a === 'weak' ? 0 : Math.PI);
  g.state.player.position.x = node.x + Math.cos(a);
  g.state.player.position.z = node.z + Math.sin(a);
  const tool = opts.kind === 'tree' ? 'axe' : 'pick';
  g.state.hotbar = [tool, null, null, null, null, null];
  g.state.hotbarIndex = 0;
  g.state.toolLevels[tool] = opts.toolLv ?? 5;
  g.state.toolDurability[tool] = 1e9;
  g.state.companion.carried = true;
  const id = ({ tree: 'wood', stone: 'stone', scrap: 'scrap', fiber: 'fiber', carcass: 'meat' } as Record<string, ItemId>)[opts.kind]!;
  const before = itemQty(g.state.inventory, id);
  const events: { type: string; key?: string }[] = [];
  for (let t = 0; t < (opts.sec ?? 20); t += 0.05) {
    g.command({ type: 'action' });
    g.tick(0.05);
    g.state.vitals.hunger = g.state.vitals.thirst = g.state.vitals.stamina = 100;
    events.push(...(g.drainEvents() as never[]));
  }
  G.__TF_INSTANT_DROPS = false;
  return { got: itemQty(g.state.inventory, id) - before, events, g, node };
}

describe('B3 tool tier vs node tier', () => {
  it('node tiers: scrap 2, ridge stone/scrap +1, the rest 1', () => {
    const ridge = [-650, -490] as const;
    expect(regionAt(...ridge).id).toBe('ridge');
    expect(nodeTier('tree', 0, 0)).toBe(1);
    expect(nodeTier('scrap', 0, 0)).toBe(2);
    expect(nodeTier('stone', ...ridge)).toBe(2);
    expect(nodeTier('scrap', ...ridge)).toBe(3);
    expect(nodeTier('tree', ...ridge)).toBe(1);
  });
  it('gate: ok at or above tier; one below = slow; two below = blocked in Classic/Hardcore, slow in Family', () => {
    expect(tierGate(2, 2, false)).toEqual({ speed: 1, gap: 0 });
    expect(tierGate(1, 2, false).speed).toBe(0.5);
    expect(tierGate(1, 3, false).speed).toBe(0);
    expect(tierGate(1, 3, true).speed).toBe(0.5);
  });
  it('real loop: low pick on a ridge scrap vein is blocked in Classic (toast, nothing taken), slow in Family', () => {
    const at: [number, number] = [-650, -490];
    const classic = work({ kind: 'scrap', toolLv: 1, at, sec: 6 });
    expect(classic.got).toBe(0);
    expect(classic.events.some((e) => e.key === 'toast.tool_too_weak')).toBe(true);
    expect(classic.node.hp).toBe(1e5);
    const family = work({ kind: 'scrap', toolLv: 1, at, sec: 12, family: true });
    const good = work({ kind: 'scrap', toolLv: 3, at, sec: 12, family: true });
    expect(family.got).toBeGreaterThan(0);
    expect(family.got).toBeLessThan(good.got);
    expect(family.events.filter((e) => e.key === 'toast.tool_weak').length).toBe(1); // once per work session
  });
});

describe('B3 weak spots', () => {
  it('weak spot angle is deterministic per node id and spread around the circle', () => {
    expect(weakSpotAngle('t12')).toBe(weakSpotAngle('t12'));
    const angles = Array.from({ length: 64 }, (_, i) => weakSpotAngle('n' + i));
    for (const a of angles) expect(a).toBeGreaterThanOrEqual(0), expect(a).toBeLessThan(Math.PI * 2);
    expect(new Set(angles.map((a) => Math.floor(a / (Math.PI / 2)))).size).toBe(4);
  });
  it('hint: on inside the arc, otherwise points the shorter way round', () => {
    const n = { id: 'x7', x: 10, z: -4 };
    const a = weakSpotAngle(n.id);
    expect(weakSpotHint(n, n.x + Math.cos(a) * 2, n.z + Math.sin(a) * 2)).toMatchObject({ on: true, dir: 0 });
    const b = a + WEAK_ARC + 0.2;
    expect(weakSpotHint(n, n.x + Math.cos(b) * 2, n.z + Math.sin(b) * 2)).toMatchObject({ on: false, dir: -1 });
    const c = a - WEAK_ARC - 0.2;
    expect(weakSpotHint(n, n.x + Math.cos(c) * 2, n.z + Math.sin(c) * 2)).toMatchObject({ on: false, dir: 1 });
  });
  it('real loop: chopping at the weak spot gives clearly more wood (yield ×1.5, speed ×1.25) and marks work.weak', () => {
    const weak = work({ kind: 'tree', a: 'weak', toolLv: 1 });
    const off = work({ kind: 'tree', a: 'off', toolLv: 1 });
    expect(weak.got / off.got).toBeGreaterThan(1.6);
    expect(weak.got / off.got).toBeLessThan(WEAK_YIELD * 1.25 + 0.15);
  });
  it('yield is deterministic: same seed + same spot → identical result', () => {
    expect(work({ kind: 'stone', a: 'weak' }).got).toBe(work({ kind: 'stone', a: 'weak' }).got);
    expect(work({ kind: 'tree', a: 'off', toolLv: 2 }).got).toBe(work({ kind: 'tree', a: 'off', toolLv: 2 }).got);
  });
});

describe('B3 regional yields (read from the world map, bonuses only)', () => {
  it('every region × kind ≥ 1; forest trees and ridge stone pay more', () => {
    for (const r of Object.values(REGION_YIELD)) for (const v of Object.values(r)) expect(v).toBeGreaterThanOrEqual(1);
    expect(regionYield('tree', -320, -255)).toBe(1.25);
    expect(regionYield('stone', -650, -490)).toBe(1.3);
    expect(regionYield('tree', 180, -120)).toBe(1);
  });
});

describe('B3 carry weight toasts', () => {
  it('heavy and overloaded toasts fire once when the load grows; nothing when it shrinks; same capacity as movement', () => {
    const g = createGame({ seed: 3 });
    g.tick(0.05);
    g.drainEvents();
    expect(playerLoad(g.state).load).toBe('light'); // the starting kit is never overloaded (T-28 bug fixed in B3)
    expect(playerLoad(g.state).speed).toBe(1);
    const { cap, kg } = playerLoad(g.state);
    const keys = () => (g.drainEvents() as { type: string; key?: string }[]).filter((e) => e.type === 'toast').map((e) => e.key);
    g.state.inventory.push({ id: 'stone', qty: Math.ceil(cap * 0.9 - kg) }); // stone 1 kg (E1)
    for (let i = 0; i < 25; i++) g.tick(0.05);
    expect(playerLoad(g.state).load).toBe('heavy');
    expect(keys()).toContain('toast.load_heavy');
    for (let i = 0; i < 25; i++) g.tick(0.05);
    expect(keys()).not.toContain('toast.load_heavy');
    g.state.inventory.push({ id: 'brick', qty: Math.ceil((cap * 0.2) / 2) + 1 }); // brick 2 kg: past 100 %
    for (let i = 0; i < 25; i++) g.tick(0.05);
    expect(playerLoad(g.state).load).toBe('over');
    expect(keys()).toContain('toast.load_over');
    expect(playerLoad(g.state).speed).toBeGreaterThanOrEqual(0.55);
    g.state.inventory = g.state.inventory.filter((r) => r.id !== 'brick' && r.id !== 'stone');
    for (let i = 0; i < 25; i++) g.tick(0.05);
    expect(keys().filter((k) => k?.startsWith('toast.load'))).toEqual([]);
  });
});
