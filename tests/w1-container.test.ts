import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, PlacedBuild } from '../shared/types.ts';
import { moveIn, moveOut, contentsOf, CONTAINER_SLOTS } from '../shared/container.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { can } from '../shared/rights.ts';

const setup = (family = true) => {
  const g = createGame({ seed: 12 });
  g.state.familyMode = family;
  g.addPlayer('kid', { profile: 'child', char: 'jacqueline' } as never);
  const host = Object.values(g.state.players).find((m) => m.host)!.id;
  const p = g.state.player.position;
  const crate: PlacedBuild = { uid: 'c1', id: 'crate', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0, hp: 100, owner: host, access: 'family' };
  g.state.builds.push(crate);
  const kp = g.state.slices.kid!.player.position;
  kp.x = p.x + 1;
  kp.z = p.z;
  g.state.inventory.length = 0;
  g.state.slices.kid!.inventory.length = 0;
  addItem(g.state.inventory, 'wood', 50);
  addItem(g.state.slices.kid!.inventory, 'stone', 5);
  return { g, host, crate };
};

describe('W1 container', () => {
  it('put and take move items between bag and crate; totals never change', () => {
    const { g, crate } = setup();
    const total = () => itemQty(g.state.inventory, 'wood') + (contentsOf(crate).find((s) => s.id === 'wood')?.qty ?? 0);
    expect(moveIn(g.state, 'c1', 'wood', 20)).toEqual({ ok: true });
    expect(total()).toBe(50);
    expect(moveOut(g.state, 'c1', 'wood', 5)).toEqual({ ok: true });
    expect(total()).toBe(50);
    expect(moveOut(g.state, 'c1', 'wood', 99)).toMatchObject({ ok: false, reason: 'missing' });
    expect(moveIn(g.state, 'c1', 'wood', 999)).toMatchObject({ ok: false, reason: 'missing' });
    expect(moveIn(g.state, 'c1', 'nonsense', 1)).toMatchObject({ ok: false, reason: 'bad_item' });
    expect(moveIn(g.state, 'c1', 'wood', -3)).toMatchObject({ ok: false, reason: 'bad_item' });
  });

  it('family crate: the child puts in, cannot take out; an adult can', () => {
    const { g, host } = setup();
    expect(g.command({ type: 'containerPut', uid: 'c1', item: 'stone', qty: 3 }, 'kid')).toBeDefined();
    expect(contentsOf(g.state.builds.find((b) => b.uid === 'c1')!).find((s) => s.id === 'stone')?.qty).toBe(3);
    g.command({ type: 'containerTake', uid: 'c1', item: 'stone', qty: 3 }, 'kid');
    expect(itemQty(g.state.slices.kid!.inventory, 'stone')).toBe(2);
    g.command({ type: 'containerTake', uid: 'c1', item: 'stone', qty: 3 }, host);
    expect(itemQty(g.state.inventory, 'stone')).toBe(3);
  });

  it('a personal crate is closed to everybody else; a failed move changes nothing', () => {
    const { g, crate } = setup();
    crate.access = 'personal';
    g.command({ type: 'containerPut', uid: 'c1', item: 'stone', qty: 1 }, 'kid');
    expect(contentsOf(crate)).toHaveLength(0);
    expect(itemQty(g.state.slices.kid!.inventory, 'stone')).toBe(5);
    expect(can(g.state, 'kid', 'store_take', crate)).toBe(false);
  });

  it('the stack-count cap holds, and a full crate keeps the items in the bag', () => {
    const { g, crate } = setup();
    crate.store = { slots: Array.from({ length: CONTAINER_SLOTS }, (_, i) => ({ id: (['stone', 'fiber', 'meat', 'hide', 'scrap', 'bone', 'brick', 'cloth', 'flour', 'bread', 'plank', 'rope'] as const)[i]!, qty: 1 })) };
    expect(moveIn(g.state, 'c1', 'wood', 5)).toMatchObject({ ok: false, reason: 'full' });
    expect(itemQty(g.state.inventory, 'wood')).toBe(50);
  });

  it('txId makes a repeated put harmless; out of reach is refused', () => {
    const { g, crate } = setup();
    expect(moveIn(g.state, 'c1', 'wood', 10, 'tx-1')).toEqual({ ok: true });
    expect(moveIn(g.state, 'c1', 'wood', 10, 'tx-1')).toMatchObject({ ok: false, reason: 'dup' });
    expect(itemQty(g.state.inventory, 'wood')).toBe(40);
    g.state.player.position.x += 50;
    expect(moveOut(g.state, 'c1', 'wood', 1)).toMatchObject({ ok: false, reason: 'far' });
    expect(contentsOf(crate)[0]!.qty).toBe(10);
  });

  it('demolishing a crate returns its contents to whoever tore it down; saves round-trip', () => {
    const { g } = setup();
    moveIn(g.state, 'c1', 'wood', 30);
    const g2 = createGame({ seed: 12 });
    expect(g2.deserialize(g.serialize())).toBe(true);
    expect(contentsOf(g2.state.builds.find((b) => b.uid === 'c1')!)[0]!.qty).toBe(30);
    g.command({ type: 'buildDemolish', uid: 'c1' });
    expect(g.state.builds.some((b) => b.uid === 'c1')).toBe(false);
    expect(itemQty(g.state.inventory, 'wood')).toBe(51); // 50 back + half of the crate's own 3 wood
  });

  it('every crate move by someone else is in the change log', () => {
    const { g, host } = setup();
    g.command({ type: 'containerPut', uid: 'c1', item: 'stone', qty: 1 }, 'kid');
    expect(g.state.changeLog?.some((e) => e.act === 'put' && e.pid === 'kid')).toBe(true);
    void host;
  });
});
