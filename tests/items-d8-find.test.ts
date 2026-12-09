/**
 * ITEMS I-D8 (S-5806a62) — «find an item»: matching by id / name prefix / substring, per-member hits (bag plain + unique
 * pieces, village boxes with distance, goods on sale listed but not counted), short queries find nothing, read-only.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { woBoxPut } from '../shared/contracts.ts';
import { findItems, matchItems } from '../shared/item-find.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const NAMES: Record<string, string[]> = { axe: ['Топор', 'Axe'], wood: ['Дерево', 'Wood'], plank: ['Доска', 'Plank'] };
const names = (id: string) => NAMES[id] ?? [];

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  for (const id of ['dad', 'kid']) acc(s, id).inventory = [];
  addItem(acc(s, 'dad').inventory, 'wood' as never, 12);
  acc(s, 'dad').inventory.push({ id: 'axe' as never, qty: 1, uid: 'u1', g: 3, dur: 80 });
  acc(s, 'kid').inventory.push({ id: 'axe' as never, qty: 1, uid: 'u2', g: 0 });
  woBoxPut(s, 'kid', s.villages[1]!.id, 'plank', 9);
  return { r, s };
}

describe('I-D8 find an item', () => {
  it('matches by id, name prefix and substring; exact first; too short finds nothing', () => {
    expect(matchItems('axe', names)[0]).toBe('axe');
    expect(matchItems('топ', names)).toContain('axe');
    expect(matchItems('ТОПОР', names)[0]).toBe('axe');
    expect(matchItems('x', names)).toEqual([]);
    expect(matchItems('', names)).toEqual([]);
  });

  it('lists every holder: unique pieces one by one with grade, plain units summed', () => {
    const { s } = room();
    const axe = findItems(s, 'топор', names).find((g) => g.item === 'axe')!;
    expect(axe.total).toBe(2);
    expect(axe.hits.filter((h) => h.where === 'bag').map((h) => [h.pid, h.g, h.dur])).toEqual(expect.arrayContaining([['dad', 3, 80], ['kid', 0, undefined]]));
    const wood = findItems(s, 'wood', names).find((g) => g.item === 'wood')!;
    expect(wood.hits).toEqual([{ pid: 'dad', where: 'bag', qty: 12 }]);
  });

  it('finds goods waiting in a village box with the village and the distance', () => {
    const { s } = room();
    const plank = findItems(s, 'доск', names).find((g) => g.item === 'plank')!;
    const box = plank.hits.find((h) => h.where === 'box')!;
    expect(box).toMatchObject({ pid: 'kid', village: s.villages[1]!.id, qty: 9 });
    expect(typeof box.dist === 'number' || box.dist === null).toBe(true);
    expect(plank.total).toBe(9);
  });

  it('read-only: the world hash does not change', () => {
    const { r, s } = room();
    const h = r.stateHash();
    findItems(s, 'a', names);
    findItems(s, 'axe', names);
    expect(r.stateHash()).toBe(h);
  });
});
