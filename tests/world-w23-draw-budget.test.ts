/** W23 (S-c765836): the frame draw-call budget table and owner split (client/src/render/world2/draw-budget.ts, pure). */
import { describe, expect, it } from 'vitest';
import { callsByOwner, DRAW_BUDGET, drawOwner, FRAME_BUDGET, overBudget } from '../client/src/render/world2/draw-budget.ts';

describe('W23 draw-call budget', () => {
  it('the shares add up to the 150-call phone frame', () => {
    expect(Object.values(DRAW_BUDGET).reduce((s, b) => s + b.calls, 0)).toBe(FRAME_BUDGET);
    expect(FRAME_BUDGET).toBe(150);
  });

  it('census keys land with the lane that draws them', () => {
    const cases: [string, string][] = [
      ['char-adam', 'characters'],
      ['char-jacqueline-ai/rig-batch', 'characters'],
      ['Group[npc-far]/npc-far', 'fauna'],
      ['Group[rig-batch]', 'fauna'],
      ['Group[trav]/rig-batch', 'fauna'],
      ['Group[build-holder]/glb-building', 'builds'],
      ['trees/tree-impostors', 'vegetation'],
      ['undergrowth/glb-rocks', 'vegetation'],
      ['Group[resource-nodes]/resource-nodes:tree', 'vegetation'],
      ['terrain/terrain-near', 'world'],
      ['lake/water-surface', 'world'],
      ['boats/static-merge', 'world'],
      ['Group[stables]/stables', 'world'],
      ['Group[rs]/static-merge', 'world'],
      ['Group[signposts]/signpost-ghost', 'world'],
      ['blob-shadow', 'world'],
      ['camp-props/smoke-0', 'camp'],
      ['sky', 'sky'],
      ['story-world/story-lantern', 'story'],
      ['b1-bosses/b1-stations', 'combat'],
      ['Points[?]', 'other'],
    ];
    for (const [k, o] of cases) expect(drawOwner(k), k).toBe(o);
  });

  it('split and over-budget list (worst first)', () => {
    const by = callsByOwner({
      'char-adam': { main: 30, shadow: 4 },
      'trees': { main: 20, shadow: 5 },
      'terrain': { main: 1, shadow: 0 },
    });
    expect(by.characters).toBe(34);
    expect(by.vegetation).toBe(25);
    expect(by.world).toBe(1);
    expect(overBudget(by)).toEqual([
      { owner: 'characters', calls: 34, budget: 30 },
      { owner: 'vegetation', calls: 25, budget: 22 },
    ]);
  });
});
