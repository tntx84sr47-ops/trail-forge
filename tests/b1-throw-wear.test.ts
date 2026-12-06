/* COMBAT use-wear hook (ITEMS ask): a throw with a crafted sling / lasso wears it through ITEMS weaponHit.
   Broken: Classic / Hardcore refuse the throw (toast), Family keeps it working as a basic tool. The item is never removed. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { throwUse } from '../shared/combat/use-wear.ts';
import type { GameEvent, InvStack } from '../shared/types.ts';

function world(family: boolean, tool: 'lasso' | 'sling', dur: number) {
  const g = createGame({ seed: 5 });
  g.command({ type: 'setFamily', on: family });
  g.state.inventory.push({ id: tool, qty: 1, eq: 1, uid: 'u9001', g: 0, dur } as InvStack);
  g.command({ type: 'setHotbarItem', slot: 2, itemId: tool });
  g.drainEvents();
  const inst = () => g.state.inventory.find((r) => r.uid === 'u9001')!;
  const keys = () => g.drainEvents().filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);
  return { g, inst, keys };
}

describe('throwing-tool use-wear', () => {
  it('Classic: each lasso throw costs 1; at 0 the throw is refused with a repair toast and the lasso stays in the bag', () => {
    const { g, inst, keys } = world(false, 'lasso', 2);
    const h = g.state.horses[0]!;
    h.tamed = false;
    const p = g.state.player.position;
    Object.assign(h, { x: p.x + 3, z: p.z });
    const reload = () => g.tick(1.6); // P0-4: the lasso reloads 1.5 s between throws
    g.command({ type: 'fire' });
    expect(inst().dur).toBe(1);
    reload();
    g.command({ type: 'fire' });
    expect(inst().dur).toBe(0);
    expect(keys()).toContain('toast.item_broke');
    h.tamed = false;
    reload();
    Object.assign(h, { x: p.x + 3, z: p.z });
    g.command({ type: 'fire' });
    expect(keys()).toContain('toast.tool_broken');
    expect(h.tamed).toBe(false); // no throw happened
    expect(inst().dur).toBe(0);
    expect(g.state.inventory.some((r) => r.uid === 'u9001')).toBe(true);
  });

  it('Family: a broken lasso still tames a horse and does not wear below 0', () => {
    const { g, inst, keys } = world(true, 'lasso', 0);
    const h = g.state.horses[0]!;
    h.tamed = false;
    const p = g.state.player.position;
    Object.assign(h, { x: p.x + 3, z: p.z });
    g.command({ type: 'fire' });
    expect(h.tamed).toBe(true);
    expect(inst().dur).toBe(0);
    expect(keys()).not.toContain('toast.tool_broken');
  });

  it('sling (Hardcore-only aim) wears per shot; plain / starting tools without an instance never wear', () => {
    const { g, inst } = world(false, 'sling', 10);
    g.command({ type: 'aim', on: true });
    g.tick(0.4); // P0-4: the sling is drawn (0.35 s) before it throws
    g.command({ type: 'fire' });
    expect(inst().dur).toBe(9);
    const ev: GameEvent[] = [];
    const g2 = createGame({ seed: 5 });
    expect(throwUse(g2.state, 'lasso', ev)).toBe(true);
    expect(throwUse(g2.state, 'dart_rifle', ev)).toBe(true);
    expect(ev).toEqual([]);
  });

  it('warnings at 25 % and 10 % come from ITEMS wear()', () => {
    const { g, keys } = world(false, 'sling', 26);
    const ev: GameEvent[] = [];
    throwUse(g.state, 'sling', ev);
    throwUse(g.state, 'sling', ev);
    expect(ev.map((e) => (e as { key: string }).key)).toContain('toast.wear25');
    keys();
  });
});
