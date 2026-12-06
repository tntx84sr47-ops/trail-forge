/* OD-1 boss loot (owner 2026-12-05; ITEMS bossReward / grantBossReward, wired by COMBAT in arenas.ts payBoss): every
   finish of an arena boss gives each member inside the ITEMS reward for that finish (materials, graded gear chance,
   coins on rematches). COMBAT rules: the first finish always drops gear and pays no coins here (its quest does).
   Keyed by the saved finish number — two identical worlds (or a reload) get exactly the same loot. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ARENAS, REMATCH_SEC, arenaRecords, bossTier } from '../shared/combat/arenas.ts';
import { bossesOf, hurtBoss } from '../shared/combat/bosses.ts';
import { BOSS_GEAR_POOLS, LOOT_POOLS, bossReward } from '../shared/loot.ts';
import { itemMax } from '../shared/repair.ts';
import type { GameEvent } from '../shared/types.ts';

const go = (g: ReturnType<typeof createGame>, x: number, z: number) => {
  g.state.player.position.x = x;
  g.state.player.position.z = z;
  g.state.player.position.y = g.heightAt(x, z) + 1;
};
const count = (g: ReturnType<typeof createGame>) => g.state.inventory.reduce((n, r) => n + r.qty, 0);
const rows = (g: ReturnType<typeof createGame>) => JSON.parse(JSON.stringify(g.state.inventory)) as { id: string; qty: number; g?: number; dur?: number; uid?: string }[];

/** Calm the arena boss `times` times (waiting out REMATCH_SEC between), returning inventory snapshots and toasts. */
function run(seed: number, id: string, times: number, family = true) {
  const g = createGame({ seed });
  g.command({ type: 'setFamily', on: family });
  if (!family) g.state.parental.hardcoreUnlocked = true;
  const a = ARENAS.find((x) => x.id === id)!;
  go(g, a.x + a.radius, a.z);
  const after: { items: number; coins: number; inv: ReturnType<typeof rows>; pile: ReturnType<typeof rows>; toasts: { key: string; args?: Record<string, unknown> }[] }[] = [];
  for (let n = 0; n < times; n++) {
    let b;
    for (let i = 0; i < REMATCH_SEC * 10 + 40 && !(b = bossesOf(g.state).find((x) => x.id === id && x.mode !== 'calmed' && x.mode !== 'defeated')); i++) {
      go(g, a.x + a.radius, a.z);
      g.tick(0.1);
      g.drainEvents();
    }
    expect(b, `${id} spawned for fight ${n + 1}`).toBeTruthy();
    const items0 = count(g);
    hurtBoss(g.state, b!, 99999, { events: [] as GameEvent[], heightAt: g.heightAt }, 'net');
    const toasts: { key: string; args?: Record<string, unknown> }[] = [];
    for (let i = 0; i < 5; i++) {
      g.tick(0.1);
      for (const e of g.drainEvents()) if (e.type === 'toast') toasts.push(e as never);
    }
    after.push({ items: count(g) - items0, coins: g.state.coins, inv: rows(g), pile: (g.state.drops ?? []).filter((d) => d.row).map((d) => JSON.parse(JSON.stringify(d.row))), toasts });
  }
  return { g, a, after };
}

describe('K10 rematch reward', () => {
  it('first finish: ITEMS materials + a guaranteed graded gear piece, no coins (its quest pays); rematches: the exact ITEMS reward', () => {
    const { g, a, after } = run(8, 'boss_breakwood', 4);
    const tier = bossTier(a);
    expect(arenaRecords(g.state)[a.id]!.wins).toBe(4);
    let coins = after[0]!.coins;
    for (let k = 0; k < 4; k++) {
      const r = bossReward(g.state.seed, a.id, k, tier, tier);
      const mats = after[k]!.toasts.filter((t) => t.key === 'toast.rematch_reward').map((t) => t.args);
      expect(mats).toEqual(r.items.map((it) => ({ item: it.id, qty: it.qty })));
      for (const it of r.items) expect(LOOT_POOLS[tier]).toContain(it.id);
      const gearT = after[k]!.toasts.find((t) => t.key.startsWith('toast.boss_gear_'));
      if (k === 0) expect(gearT, 'first finish always drops gear').toBeTruthy();
      else expect(!!gearT).toBe(!!r.gear);
      if (gearT) {
        const id = String(gearT.args!.item);
        expect(BOSS_GEAR_POOLS[tier]).toContain(id);
        // LEAD P0-2: this phone's gear lies in the boss pile until walked over (a whole row with its uid)
        const row = [...after[k]!.inv, ...after[k]!.pile].filter((x) => x.id === id && x.uid).pop()!;
        expect(row.g).toBeLessThanOrEqual(3);
        expect(row.dur).toBe(itemMax(id, row.g as 0));
      }
      const coinT = after[k]!.toasts.find((t) => t.key === 'toast.boss_reward');
      if (k === 0) {
        expect(coinT).toBeUndefined();
      } else {
        expect(after[k]!.coins - coins).toBe(r.coins);
        expect(r.coins).toBeGreaterThan(0);
        expect(coinT!.args).toEqual({ coins: r.coins });
      }
      coins = after[k]!.coins;
    }
    const uids = after[3]!.inv.map((x) => x.uid).filter(Boolean);
    expect(new Set(uids).size).toBe(uids.length);
  });

  it('same world, same fights → the same loot (no reroll by reloading)', () => {
    const pick = (r: ReturnType<typeof run>) => r.after.map((s) => s.toasts);
    expect(JSON.stringify(pick(run(8, 'boss_breakwood', 3)))).toBe(JSON.stringify(pick(run(8, 'boss_breakwood', 3))));
  });

  it('Hardcore pays the same way (defeated counts like calmed)', () => {
    const { after } = run(9, 'boss_breakwood', 2, false);
    expect(after[0]!.toasts.some((t) => t.key.startsWith('toast.boss_gear_'))).toBe(true);
    expect(after[1]!.toasts.some((t) => t.key === 'toast.boss_reward')).toBe(true);
  });

  it('tiers follow the chapter: early bosses tier 0–1, the last chapters tier 3–4; open-world bosses use their quest chapter', () => {
    const t = (id: string) => bossTier(ARENAS.find((a) => a.id === id)!);
    expect(t('boss_tinnik')).toBe(0);
    expect(t('boss_breakwood')).toBe(1);
    expect(t('boss_dark_deer')).toBe(4);
    const guardian = ARENAS.find((a) => a.id === 'boss_murk_guardian');
    if (guardian) expect(t('boss_murk_guardian')).toBe(1); // quest ch4_thorn
  });
});
