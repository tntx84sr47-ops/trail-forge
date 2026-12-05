/* K10 rematch reward (ITEMS I11 shared/loot.ts wired by COMBAT in arenas.ts): the first finish of an arena boss pays only
   through its quest; every later finish at the arena gives each member inside one plain material (no coins, no gear),
   keyed by the saved rematch number — two identical worlds (or a reload) get exactly the same reward. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ARENAS, REMATCH_SEC, arenaRecords, bossTier } from '../shared/combat/arenas.ts';
import { bossesOf, hurtBoss } from '../shared/combat/bosses.ts';
import { LOOT_POOLS, rematchMaterials } from '../shared/loot.ts';
import type { GameEvent } from '../shared/types.ts';

const go = (g: ReturnType<typeof createGame>, x: number, z: number) => {
  g.state.player.position.x = x;
  g.state.player.position.z = z;
  g.state.player.position.y = g.heightAt(x, z) + 1;
};
const count = (g: ReturnType<typeof createGame>) => g.state.inventory.reduce((n, r) => n + r.qty, 0);

/** Calm the arena boss `times` times (waiting out REMATCH_SEC between), returning inventory snapshots and toasts. */
function run(seed: number, id: string, times: number, family = true) {
  const g = createGame({ seed });
  g.command({ type: 'setFamily', on: family });
  if (!family) g.state.parental.hardcoreUnlocked = true;
  const a = ARENAS.find((x) => x.id === id)!;
  go(g, a.x + a.radius, a.z);
  const after: { items: number; coins: number; toasts: { key: string; args?: Record<string, unknown> }[] }[] = [];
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
    after.push({ items: count(g) - items0, coins: g.state.coins, toasts });
  }
  return { g, a, after };
}

describe('K10 rematch reward', () => {
  it('first finish: no material; each rematch: one plain material from the tier pool + RU/EN toast; coins untouched', () => {
    const { g, a, after } = run(8, 'boss_breakwood', 3);
    expect(arenaRecords(g.state)[a.id]!.wins).toBe(3);
    expect(after[0]!.toasts.some((t) => t.key === 'toast.rematch_reward')).toBe(false);
    for (const k of [1, 2]) {
      const r = rematchMaterials(g.state.seed, a.id, k - 1, bossTier(a), bossTier(a));
      expect(after[k]!.items, `rematch ${k}`).toBe(r.items[0]!.qty);
      const t = after[k]!.toasts.find((x) => x.key === 'toast.rematch_reward')!;
      expect(t.args).toEqual({ item: r.items[0]!.id, qty: r.items[0]!.qty });
      expect(LOOT_POOLS[bossTier(a)]).toContain(r.items[0]!.id);
      expect(r.grade).toBeLessThanOrEqual(3);
    }
    expect(after[2]!.coins).toBe(after[0]!.coins);
  });

  it('same world, same fights → the same rewards (no reroll by reloading)', () => {
    const x = run(8, 'boss_breakwood', 2).after.map((s) => s.toasts.filter((t) => t.key === 'toast.rematch_reward'));
    const y = run(8, 'boss_breakwood', 2).after.map((s) => s.toasts.filter((t) => t.key === 'toast.rematch_reward'));
    expect(JSON.stringify(x)).toBe(JSON.stringify(y));
  });

  it('Hardcore rematch pays the same way (defeated counts like calmed)', () => {
    const { after } = run(9, 'boss_breakwood', 2, false);
    expect(after[1]!.toasts.some((t) => t.key === 'toast.rematch_reward')).toBe(true);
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
