/**
 * W23 (S-c765836): WORLD owns the frame draw-call budget (LEAD's e2e audit: "the g-graphics 150-call budget needs a
 * real owner"). The phone target is 150 draw calls per frame, shadow pass included (iPhone 17 Pro Max). This table
 * splits it between the systems that draw, so a system that grows past its share is named, measured and sent to its
 * owner instead of everyone squeezing the frame. Numbers: docs/world/DRAW-BUDGET.md (measured with
 * tests/e2e/world-w23-draw-budget.spec.ts). Pure (no three.js): root tests pin it.
 *
 * Census keys come from tests/e2e/helpers/draw-census.ts: `<top>/<first named ancestor>`, where an unnamed top-level
 * group is written `Group[<its first named descendant>]`.
 */
export const FRAME_BUDGET = 150;

export type DrawOwner = 'characters' | 'fauna' | 'builds' | 'vegetation' | 'world' | 'camp' | 'sky' | 'story' | 'combat' | 'other';

/** Calls per frame each system may use; sums to FRAME_BUDGET. `lane` is who changes that code. */
export const DRAW_BUDGET: Record<DrawOwner, { calls: number; lane: string; what: string }> = {
  characters: { calls: 30, lane: 'LEAD / Grok', what: 'hero, Adam, Jacqueline, remote players (char-*)' },
  fauna: { calls: 24, lane: 'Grok', what: 'villagers, travellers, animals, horses (rig-batch, npc-far)' },
  builds: { calls: 22, lane: 'Grok (G166) + WORLD hooks', what: 'player and village buildings (build-holder, glb-building, LOD levels)' },
  vegetation: { calls: 22, lane: 'Grok (g-graphics)', what: 'trees, impostors, undergrowth, rocks, reeds, grass, resource nodes' },
  world: { calls: 22, lane: 'WORLD', what: 'terrain + near patch, water + lilies, rivers, bridges, rails, piers, boats, signposts, rest stops, stables, finds, region props, blob shadows, rain puddles (W103, wet weather only)' },
  camp: { calls: 12, lane: 'Grok / Cursor', what: 'camp tent, fire, flame, smoke' },
  sky: { calls: 8, lane: 'ChatGPT (gfx) / LEAD', what: 'sky dome, clouds, sun' },
  story: { calls: 4, lane: 'LEAD', what: 'story lanterns and story props' },
  combat: { calls: 4, lane: 'COMBAT', what: 'boss stations, arena rings, combat FX' },
  other: { calls: 2, lane: '—', what: 'anything not matched above (points, debug)' },
};

const RULES: [RegExp, DrawOwner][] = [
  [/^char-/, 'characters'],
  [/^Group\[(npc-far|rig-batch|trav)\]/, 'fauna'],
  [/^Group\[build-holder\]/, 'builds'],
  [/^(trees|undergrowth|reeds|grass)\b|^Group\[resource-nodes\]/, 'vegetation'],
  [/^(terrain|lake|blob-shadow|boats)\b|^Group\[(pier-|finds-|rail|rs|pd-|signposts|stable|pasture)/, 'world'],
  [/^camp-props/, 'camp'],
  [/^sky\b/, 'sky'],
  [/^story-/, 'story'],
  [/^b1-|^combat/, 'combat'],
];

export function drawOwner(key: string): DrawOwner {
  for (const [re, o] of RULES) if (re.test(key)) return o;
  return 'other';
}

/** Calls per owner from a census `groups` map (main + shadow). */
export function callsByOwner(groups: Record<string, { main: number; shadow: number }>): Record<DrawOwner, number> {
  const out = Object.fromEntries(Object.keys(DRAW_BUDGET).map((k) => [k, 0])) as Record<DrawOwner, number>;
  for (const [k, v] of Object.entries(groups)) out[drawOwner(k)] += v.main + v.shadow;
  return out;
}

/** Owners over their share, worst first. */
export function overBudget(by: Record<DrawOwner, number>): { owner: DrawOwner; calls: number; budget: number }[] {
  return (Object.keys(by) as DrawOwner[])
    .filter((o) => by[o] > DRAW_BUDGET[o].calls)
    .map((o) => ({ owner: o, calls: by[o], budget: DRAW_BUDGET[o].calls }))
    .sort((a, b) => b.calls - b.budget - (a.calls - a.budget));
}
