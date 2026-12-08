/**
 * LEAD G-9b: family brand. One name + colour for the whole family, set by any member who owns a shop (a child too); cosmetic only
 * (no coin, no price moves); survives an ensureMarket rebuild; familyLedger adds up every member's shops.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureMarket } from '../shared/market.ts';
import { fairPrice, shopLedger, type ShopBuild } from '../shared/shops.ts';
import { BRAND_COLORS, BRAND_NAME_MAX, brandOf, brandTag, familyLedger } from '../shared/shop-brand.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `b${n++}`;
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  r.join('mum', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const [i, id] of (['dad', 'kid', 'mum'] as const).entries()) {
    r.place(id, v.center.x + i * 0.5, v.center.z + 20);
    acc(s, id).coins = 1000;
    for (const [k, q] of Object.entries({ wood: 200, plank: 100, rope: 20 })) addItem(acc(s, id).inventory, k as never, q);
  }
  for (const [uid, owner, dx] of [['d1', 'dad', 1], ['k1', 'kid', 3]] as const)
    s.builds.push({ uid, id: 'crate', mat: 'wood', x: v.center.x + dx, y: 0, z: v.center.z + 20, rot: 0, owner, access: 'family' } as ShopBuild);
  cmd(r, 'dad', { type: 'shopOpen', uid: 'd1', name: 'Яблоки', txId: tx() });
  cmd(r, 'kid', { type: 'shopOpen', uid: 'k1', name: 'Камушки', txId: tx() });
  return { r, s };
}

describe('G-9b family brand', () => {
  it('a member with a shop sets it, a child too; a member without a shop cannot; name is cleaned and capped', () => {
    const { r, s } = room();
    expect(brandOf(s)).toBeNull();
    expect(cmd(r, 'mum', { type: 'shopBrand', name: 'Нет лавки', color: 1 })).toBe(false);
    expect(brandOf(s)).toBeNull();
    expect(cmd(r, 'kid', { type: 'shopBrand', name: '  <b>Дом</b>   Бедоевых и ещё очень длинное имя ', color: 5 })).toBe(true);
    const b = brandOf(s)!;
    expect(b.name.length).toBeLessThanOrEqual(BRAND_NAME_MAX);
    expect(b.name.includes('<')).toBe(false);
    expect(b.color).toBe(5);
    expect(b.by).toBe('kid');
    expect(brandTag(s)).toContain(b.name);
  });
  it('rejects bad colours and non-strings; empty name clears; clearing nothing is refused', () => {
    const { r, s } = room();
    expect(cmd(r, 'dad', { type: 'shopBrand', name: 'X', color: BRAND_COLORS.length })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopBrand', name: 'X', color: -1 })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopBrand', name: 'X', color: 1.5 })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopBrand', name: 7, color: 1 })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopBrand', name: '', color: 1 })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopBrand', name: 'Дом', color: 2 })).toBe(true);
    expect(cmd(r, 'dad', { type: 'shopBrand', name: ' ', color: 2 })).toBe(true);
    expect(brandOf(s)).toBeNull();
  });
  it('moves no coin and survives a market rebuild', () => {
    const { r, s } = room();
    const L0 = ledger(s);
    cmd(r, 'dad', { type: 'shopBrand', name: 'Дом', color: 3 });
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    delete (s.market as { packs?: unknown }).packs; // force the rebuild path
    ensureMarket(s);
    expect(brandOf(s)?.name).toBe('Дом');
  });
  it('familyLedger adds every member shop and keeps the per-member line', () => {
    const { r, s } = room();
    cmd(r, 'dad', { type: 'containerPut', uid: 'd1', item: 'rope', qty: 10, txId: tx() });
    const price = fairPrice('rope');
    expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'd1', item: 'rope', qty: 2, price, txId: tx() })).toBe(true);
    const f = familyLedger(s);
    const d = shopLedger(s, 'dad');
    const k = shopLedger(s, 'kid');
    expect(f.members.map((m) => m.pid)).toEqual(['dad', 'kid']);
    expect(f.shopsN).toBe(2);
    expect(f.fam).toBe(d.fam + k.fam);
    expect(f.fam).toBe(2 * price);
    expect(f.income).toBe(d.income + k.income);
    expect(f.net).toBe(d.net + k.net);
    expect(f.top[0]).toEqual({ item: 'rope', n: 2 });
  });
});
