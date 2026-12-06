/**
 * ITEMS I-B2d — the backpack summary shows what the game applies: gearTotal() = create-game gearStat (grade × variant ×
 * condition, broken = 0) and bag slots floored like bagCap. Checked against the real game loop: a drop of a new item is picked
 * up only while the bag has a free slot by that cap (a broken bag gives no slots, a graded one gives its floored bonus).
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { gearTotal } from '../shared/tool-sheet.ts';
import { levelStats } from '../shared/balance.ts';
import { skillEffects } from '../shared/skills.ts';
import { statMult } from '../shared/quality.ts';
import type { GameState } from '../shared/types.ts';

function withBag(g: number, dur: number) {
  const game = createGame({ seed: 5 });
  const st = game.state;
  st.equipment = { ...st.equipment, bag: 'ranger_bag' };
  st.equipQ = { ...(st.equipQ ?? {}), bag: { g: g as 0, dur } };
  return game;
}
/** Fill the bag with `n` distinct plain rows, drop a new item at the player's feet, report whether it was picked up. */
function picksUp(game: ReturnType<typeof createGame>, n: number): boolean {
  const st = game.state;
  const ids = ['wood', 'stone', 'fiber', 'hide', 'scrap', 'bread', 'berry', 'meat', 'water', 'rope', 'plank', 'ingot', 'cloth', 'leather', 'charcoal', 'herb', 'clay', 'brick', 'nail', 'coal', 'sand', 'glass', 'wool', 'feather', 'bone', 'resin', 'salt', 'flint', 'reed', 'wax', 'honey', 'egg', 'milk', 'flour', 'grain', 'seed', 'vegetable', 'fish', 'shell', 'pearl'];
  st.inventory = Array.from({ length: n }, (_, i) => ({ id: (ids[i] ?? `x${i}`) as never, qty: 1 }));
  const p = st.player.position;
  (st.drops ??= []).push({ id: 'ib2d', item: 'arrow' as never, qty: 1, x: p.x, y: p.y, z: p.z, fx: p.x, fy: p.y, fz: p.z, t: 1 });
  for (let i = 0; i < 10; i++) game.tick(0.1);
  return !st.drops!.some((d) => d.id === 'ib2d');
}

describe('I-B2d graded gear totals', () => {
  it('matches gearStat: base × statMult × variant; broken gives nothing; slots are floored', () => {
    const st = { equipment: { chest: 'hide_vest', bag: 'ranger_bag' }, equipQ: { chest: { g: 4, dur: 50 }, bag: { g: 4, dur: 50 } } } as unknown as GameState;
    expect(gearTotal(st, 'armor')).toBeCloseTo(15 * statMult(4, 1, 50), 1);
    expect(gearTotal(st, 'warmth')).toBeCloseTo(4 * statMult(4, 1, 50), 1);
    expect(gearTotal(st, 'bagSlots')).toBe(Math.floor(4 * statMult(4, 1, 50)));
    const broken = { equipment: { bag: 'ranger_bag' }, equipQ: { bag: { g: 2, dur: 0 } } } as unknown as GameState;
    expect(gearTotal(broken, 'bagSlots')).toBe(0);
    const plain = { equipment: { chest: 'hide_vest' }, equipQ: {} } as unknown as GameState;
    expect(gearTotal(plain, 'armor')).toBe(15);
  });

  it('the real bag cap equals level + skills + gearTotal(bagSlots) (broken bag and graded bag)', () => {
    for (const [g, dur] of [
      [2, 0],
      [4, 60],
      [0, 60],
    ] as const) {
      const game = withBag(g, dur);
      const st = game.state;
      const cap = levelStats(st.vitals.level).bagSlots + skillEffects(st).bagSlots + gearTotal(st, 'bagSlots');
      expect(picksUp(game, cap - 1)).toBe(true);
      expect(picksUp(withBag(g, dur), cap)).toBe(false);
    }
  });
});
