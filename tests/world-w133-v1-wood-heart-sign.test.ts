/**
 * WORLD W133 V1-WOOD-HEART-SIGN — the arrival card names the wood's giant (client/src/render/world2/v1-woodland.ts,
 * pure): no giant (before the forest is built) → the W127 line alone; with one → the line, then a sentence by the
 * giant's real kind, RU and EN.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { V1_HEART_OAK, v1Hearts, v1WoodCard, v1WoodHearts, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const st = { seed: 133, mapId: 'moontrail', camp: { x: 0, y: 0, z: 0 }, villages: [] } as never;
const mat = (x: number, z: number) => ({ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 5, z, 1] });
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W133 v1 wood heart sign', () => {
  it('the card adds where the giant stands, by its kind', () => {
    resetV1Trees(st);
    const pines: ReturnType<typeof mat>[] = [], birches: ReturnType<typeof mat>[] = [];
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) {
      noteV1Tree(-300 + x, -300 + z);
      ((x + z) % 8 === 0 ? pines : birches).push(mat(-300 + x, -300 + z));
    }
    const w = v1Woodlands(st).find((q) => q.id)!;
    const plain = v1WoodCard(st, w.id)!;
    expect(plain.en).toBe(w.line![1]); // no giant yet: the W127 line alone
    v1WoodHearts(st, new Map([['./assets/nature/PineTree_1.glb', pines], ['./assets/nature/BirchTree_1.glb', birches], [`./assets/nature/${V1_HEART_OAK}`, []]]));
    const h = v1Hearts.find((q) => q.id === w.id)!;
    const c = v1WoodCard(st, w.id)!;
    const say = /CommonTree/.test(h.kind) ? ['старый дуб', 'old oak'] : /Birch/.test(h.kind) ? ['старая берёза', 'old birch'] : ['старая сосна', 'old pine'];
    expect(c.en).toBe(`${w.line![1]}. An ${say[1]} stands at its heart`);
    expect(c.ru).toBe(`${w.line![0]}. Посреди стоит ${say[0]}`);
    expect(c.name.en).toBe(w.name![1]);
  });
});
