/**
 * ITEMS owner directive 2026-12-05: boss rematch rewards are serious — an adequate coin sum (commensurate with the coin
 * catalog), several different materials and a chance at graded gear. Deterministic per (seed, boss, index); paid per
 * member through grantBossReward; gear is a durable uid instance, repairable like a crafted one.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { itemPrice } from '../shared/economy.ts';
import { QUALITY_GEAR } from '../shared/quality.ts';
import { BOSS_GEAR_POOLS, BOSS_HOUR_FULL, BOSS_OVER_RATE, LOOT_CAP, LOOT_POOLS, bossPayQuote, bossReward, cleanBossPay, grantBossReward } from '../shared/loot.ts';
import { checkInvariants } from '../shared/invariants.ts';

const RU = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const EN = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const N = 4000;

function stats(tier: number) {
  let coins = 0, goods = 0, gear = 0, gearValue = 0, minCoins = Infinity, maxCoins = 0;
  for (let i = 0; i < N; i++) {
    const r = bossReward(11, 'boss_x', i, tier, tier);
    coins += r.coins;
    minCoins = Math.min(minCoins, r.coins);
    maxCoins = Math.max(maxCoins, r.coins);
    goods += r.items.reduce((a, it) => a + itemPrice(it.id) * it.qty, 0);
    if (r.gear) { gear++; gearValue += itemPrice(r.gear.id); }
  }
  return { coins: coins / N, goods: goods / N, gearRate: gear / N, gearValue: gearValue / N, minCoins, maxCoins };
}

describe('boss rematch reward', () => {
  it('table: coins rise with tier and stay commensurate with prices (a top-boss rematch ≈ a small quest step)', () => {
    const rows = [0, 1, 2, 3, 4].map(stats);
    for (let t = 1; t <= 4; t++) {
      expect(rows[t]!.coins).toBeGreaterThan(rows[t - 1]!.coins);
      expect(rows[t]!.goods).toBeGreaterThan(rows[t - 1]!.goods);
      expect(rows[t]!.gearRate).toBeGreaterThan(rows[t - 1]!.gearRate);
    }
    expect(rows[0]!.minCoins).toBeGreaterThanOrEqual(25);
    expect(rows[0]!.coins).toBeGreaterThan(2 * itemPrice('hammer')); // even the first boss pays two hammers
    expect(rows[4]!.coins).toBeGreaterThan(3 * itemPrice('saddle')); // a top boss: three saddles…
    expect(rows[4]!.maxCoins).toBeLessThanOrEqual(220); // …but one rematch stays below a big quest step (300–500)
    expect(rows[4]!.coins + rows[4]!.goods + rows[4]!.gearValue).toBeLessThan(400);
  });
  it('several DIFFERENT materials from the tier pool, gear only from the tier gear pool (graded, repairable)', () => {
    for (let t = 0; t <= 4; t++)
      for (let i = 0; i < 300; i++) {
        const r = bossReward(5, 'boss_il', i, t, t);
        expect(r.items.length).toBe(t <= 1 ? 2 : 3);
        expect(new Set(r.items.map((x) => x.id)).size).toBe(r.items.length);
        for (const it of r.items) { expect(LOOT_POOLS[t]).toContain(it.id); expect(it.qty).toBeGreaterThanOrEqual(1); }
        expect(r.grade).toBeLessThanOrEqual(LOOT_CAP);
        if (r.gear) {
          expect(BOSS_GEAR_POOLS[t]).toContain(r.gear.id);
          expect(QUALITY_GEAR.has(r.gear.id)).toBe(true);
          expect(r.gear.g).toBe(r.grade);
        }
      }
  });
  it('deterministic per (seed, boss, index); another index / boss / world differs', () => {
    expect(bossReward(3, 'boss_il', 7, 2, 2)).toEqual(bossReward(3, 'boss_il', 7, 2, 2));
    const sig = (seed: number, id: string) => Array.from({ length: 30 }, (_, i) => JSON.stringify(bossReward(seed, id, i, 3, 3))).join();
    expect(sig(3, 'boss_il')).not.toBe(sig(4, 'boss_il'));
    expect(sig(3, 'boss_il')).not.toBe(sig(3, 'boss_tinnik'));
  });
  it('grantBossReward pays the member (coins, plain stacks, toasts to that pid), refuses an unknown member; gear is a full-durability uid row', () => {
    const g = createGame({ seed: 9 });
    const s = g.state;
    let i = 0;
    while (!bossReward(9, 'boss_il', i, 4, 4).gear) i++;
    const r = bossReward(9, 'boss_il', i, 4, 4);
    const c0 = s.coins;
    const ev: { type: string; key?: string; pid?: string }[] = [];
    expect(grantBossReward(s, s.activeId, r, ev as never)).toBe(true);
    expect(s.coins).toBe(c0 + r.coins);
    for (const it of r.items) expect(s.inventory.some((x) => x.id === it.id && x.qty >= it.qty && x.uid === undefined)).toBe(true);
    const row = s.inventory.find((x) => x.id === r.gear!.id && x.uid && x.g === r.gear!.g)!;
    expect(row).toBeTruthy();
    expect(row.dur).toBeGreaterThan(0);
    expect(ev.map((e) => e.key)).toContain('toast.boss_reward');
    expect(ev.map((e) => e.key)).toContain(`toast.boss_gear_${r.gear!.g}`);
    expect(ev.every((e) => e.pid === s.activeId)).toBe(true);
    expect(grantBossReward(s, 'nobody', r, ev as never)).toBe(false);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('soft cap: full pay up to BOSS_HOUR_FULL per member per hour, then 25 %; the bucket drains with sim time', () => {
    let b: { t: number; c: number } | undefined;
    let paid = 0;
    for (let i = 0; i < 12; i++) { const q = bossPayQuote(b, i * 300, 200); paid += q.paid; b = q.bucket; } // a T4 rematch every 300 s
    // 12 × 200 offered in an hour: well below 2400, above the full allowance
    expect(paid).toBeGreaterThan(BOSS_HOUR_FULL);
    expect(paid).toBeLessThan(BOSS_HOUR_FULL + 2400 * BOSS_OVER_RATE + 1);
    // after a quiet hour the bucket is empty again: full pay
    expect(bossPayQuote(b, 11 * 300 + 3600 * 4, 200).paid).toBe(200);
    // garbage buckets pay in full and are dropped by the save hook
    expect(bossPayQuote({ t: NaN, c: 9e9 }, 0, 50).paid).toBe(50);
    expect(cleanBossPay({ a: { t: 1, c: 2 }, b: { t: 'x', c: 1 }, c: null, d: { t: 1, c: -1 } })).toEqual({ a: { t: 1, c: 2 } });
  });
  it('grantBossReward applies the cap per member and the coin toast shows what was paid', () => {
    const g = createGame({ seed: 4 });
    const s = g.state;
    const ev: { key?: string; args?: { coins?: number } }[] = [];
    const r = { grade: 0 as const, coins: 400, items: [] };
    const c0 = s.coins;
    grantBossReward(s, s.activeId, r, ev as never);
    grantBossReward(s, s.activeId, r, ev as never); // same instant: 200 full + 200 × 25 %
    expect(s.coins - c0).toBe(400 + 200 + 50);
    expect(ev.filter((e) => e.key === 'toast.boss_reward').map((e) => e.args?.coins)).toEqual([400, 250]);
    expect(s.bossPay?.[s.activeId]?.c).toBe(800);
    // no coins offered (a first finish): no coin toast, bucket untouched
    grantBossReward(s, s.activeId, { grade: 0, coins: 0, items: [] }, ev as never);
    expect(ev.filter((e) => e.key === 'toast.boss_reward').length).toBe(2);
    // the bucket survives save → load
    const g2 = createGame({ seed: 4 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    expect(g2.state.bossPay?.[g2.state.activeId]?.c).toBe(800);
  });
  it('toasts exist in RU and EN with short kid texts', () => {
    const keys = ['toast.boss_reward', ...[0, 1, 2, 3].map((g) => `toast.boss_gear_${g}`)];
    for (const k of keys)
      for (const d of [RU, EN]) {
        expect(d[k]).toBeTruthy();
        expect(d[`${k}.kid`]!.length).toBeLessThanOrEqual(48);
      }
  });
});
