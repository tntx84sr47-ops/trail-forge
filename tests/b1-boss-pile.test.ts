/* LEAD P0-2 — the boss reward lies on the ground at the boss's spot (owner playtest: "nothing dropped"). */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ARENAS, REMATCH_SEC, bossTier } from '../shared/combat/arenas.ts';
import { bossesOf, hurtBoss } from '../shared/combat/bosses.ts';
import { bossReward } from '../shared/loot.ts';
import { PILE_RING } from '../shared/combat/boss-pile.ts';
import type { GameEvent } from '../shared/types.ts';

function finishTinnik(seed: number) {
  const g = createGame({ seed });
  g.command({ type: 'setFamily', on: true });
  const a = ARENAS.find((x) => x.id === 'boss_tinnik')!;
  const go = (x: number, z: number) => {
    const p = g.state.player.position;
    p.x = x;
    p.z = z;
    p.y = g.heightAt(x, z) + 1;
  };
  let b;
  for (let i = 0; i < REMATCH_SEC * 10 + 40 && !(b = bossesOf(g.state).find((x) => x.id === a.id)); i++) {
    go(a.x + 20, a.z);
    g.tick(0.1);
    g.drainEvents();
  }
  expect(b).toBeTruthy();
  const at = { x: b!.x, z: b!.z };
  const inv0 = JSON.parse(JSON.stringify(g.state.inventory)) as { id: string; qty: number }[];
  hurtBoss(g.state, b!, 99999, { events: [] as GameEvent[], heightAt: g.heightAt }, 'net');
  const toasts: string[] = [];
  for (let i = 0; i < 3; i++) {
    go(a.x + 20, a.z);
    g.tick(0.1);
    for (const e of g.drainEvents()) if (e.type === 'toast') toasts.push((e as { key: string }).key);
  }
  for (let i = 0; i < 20; i++) g.tick(0.1); // ITEMS I-B1: the piles are physical — let them fly out and land (~1 s)
  for (const e of g.drainEvents()) if (e.type === 'toast') toasts.push((e as { key: string }).key);
  return { g, a, at, inv0, toasts, go };
}

describe('LEAD P0-2: the boss reward lies on the ground', () => {
  it('first finish: the materials and the trophy lie in a ring at the boss spot, not silently in the bag', () => {
    const { g, a, at, inv0, toasts } = finishTinnik(8);
    const r = bossReward(g.state.seed, a.id, 0, bossTier(a), bossTier(a));
    const piles = (g.state.drops ?? []).filter((d) => d.id.startsWith('bp'));
    expect(piles.length).toBe(r.items.length + 1); // + the guaranteed first-finish gear
    for (const d of piles) expect(Math.hypot(d.x - at.x, d.z - at.z)).toBeCloseTo(PILE_RING, 5);
    expect(piles.filter((d) => d.row?.uid).length).toBe(1);
    expect(JSON.parse(JSON.stringify(g.state.inventory))).toEqual(inv0); // nothing went to the bag yet
    // toasts say what lies there, the last one says where
    expect(toasts.filter((k) => k === 'toast.rematch_reward').length).toBe(r.items.length);
    expect(toasts.some((k) => k.startsWith('toast.boss_gear_'))).toBe(true);
    expect(toasts.at(-1)).toBe('toast.boss_pile');
  });

  it('walking over the piles picks everything up; the trophy arrives whole (uid, full durability)', () => {
    const { g, at, go } = finishTinnik(8);
    const piles = (g.state.drops ?? []).filter((d) => d.id.startsWith('bp')).map((d) => ({ x: d.x, z: d.z, item: d.item, qty: d.qty, uid: d.row?.uid }));
    for (const p of piles) {
      for (let i = 0; i < 4; i++) {
        go(p.x, p.z);
        g.tick(0.25);
      }
    }
    go(at.x, at.z);
    g.tick(0.1);
    expect((g.state.drops ?? []).filter((d) => d.id.startsWith('bp')).length).toBe(0);
    const gear = piles.find((p) => p.uid)!;
    expect(g.state.inventory.some((r) => r.uid === gear.uid)).toBe(true);
    for (const p of piles.filter((x) => !x.uid)) expect(g.state.inventory.some((r) => r.id === p.item)).toBe(true);
  });

  it('boss piles wait for their player past the usual 180 s ground life', () => {
    const { g, a, go } = finishTinnik(9);
    const n = (g.state.drops ?? []).filter((d) => d.id.startsWith('bp')).length;
    expect(n).toBeGreaterThan(1);
    for (let i = 0; i < 400; i++) {
      go(a.x + 40, a.z);
      g.tick(1);
    }
    expect((g.state.drops ?? []).filter((d) => d.id.startsWith('bp')).length).toBe(n);
  });
});
