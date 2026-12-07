/**
 * ITEMS I-C3 — mastery curve proof. Plays one crafter per craft family from a fresh character (profession rank 0,
 * level 1, no station) to full mastery through the real craft path (`craftOutput`: the roll, profession XP, character
 * XP), upgrading the workbench as a player would (tier 1 at once, tier 2 at rank 2, tier 3 at rank 4). At every
 * checkpoint it records the exact odds (`craftOdds`) and the grades actually rolled since the previous checkpoint.
 * Owner decision under test: 75 % Legendary at full mastery; below it, no allowed grade is unreachable by luck.
 * Pure and deterministic (fixed seeds); used by scripts/mastery-curve.mjs and tests/items-ic3-mastery-curve.test.ts.
 */
import { createGame } from '../shared/create-game.ts';
import { RECIPES, type Recipe } from '../shared/data.ts';
import { QUALITY_GEAR, type Dist, type Grade } from '../shared/quality.ts';
import { craftMastery, craftOdds, craftOutput, CRAFT_LEVEL_FULL } from '../shared/repair.ts';
import { craftProf, profRank, PROF_MAX_RANK } from '../shared/professions.ts';
import type { GameEvent, GameState, PlacedBuild } from '../shared/types.ts';

export interface Checkpoint {
  label: string;
  crafts: number;
  rank: number;
  level: number;
  tier: number;
  s: number;
  cap: Grade;
  /** exact odds in percent */
  odds: Dist;
  /** grades rolled since the previous checkpoint (counts) */
  rolled: [number, number, number, number, number];
}
export interface FamilyRun {
  family: string;
  recipe: string;
  crafts: number;
  checkpoints: Checkpoint[];
  /** big sample at full mastery: counts per grade */
  full: { n: number; rolled: [number, number, number, number, number]; odds: Dist };
}

/** One representative quality recipe per craft family (smith = tools, tailor = clothes), the first in data order. */
export function families(): { family: string; recipe: Recipe }[] {
  const out = new Map<string, Recipe>();
  for (const r of RECIPES) {
    if (!(r.qty > 0) || !QUALITY_GEAR.has(r.output)) continue;
    const f = craftProf(r);
    // I-D3b: a station-free recipe represents the family (pure mastery, no bench wear in the sample)
    const cur = f ? out.get(f) : undefined;
    const bench = (x: Recipe) => !!x.meta?.station && x.meta.station !== 'none';
    if (f && (!cur || (bench(cur) && !bench(r)))) out.set(f, r);
  }
  return [...out].map(([family, recipe]) => ({ family, recipe }));
}

function setBench(s: GameState, tier: number) {
  s.builds = s.builds.filter((b) => !/^workbench/.test(b.id) || b.native);
  if (tier < 1) return;
  const p = s.player.position;
  const id = tier === 1 ? 'workbench' : `workbench_${tier}`;
  s.builds.push({ uid: `ic3_${id}`, id, mat: 'stone', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
}

const tierFor = (rank: number) => (rank >= 4 ? 3 : rank >= 2 ? 2 : 1);

export function playFamily(family: string, recipe: Recipe, seed = 11, fullSample = 4000, maxCrafts = 20000): FamilyRun {
  const g = createGame({ seed });
  const s = g.state;
  s.builds = s.builds.filter((b) => !b.native); // a quiet camp: no village workbench in reach
  const ev: GameEvent[] = [];
  const counts = (): [number, number, number, number, number] => [0, 0, 0, 0, 0];
  const cps: Checkpoint[] = [];
  let rolled = counts();
  let crafts = 0;
  let tier = 0;
  let lastKey = '';
  const snap = (label: string) => {
    const m = craftMastery(s, recipe);
    cps.push({ label, crafts, rank: profRank(s, craftProf(recipe)!), level: s.vitals.level, tier: m.tier, s: +m.s.toFixed(4), cap: m.cap, odds: craftOdds(s, recipe).dist.map((x) => +x.toFixed(2)) as Dist, rolled });
    rolled = counts();
  };
  const craftOnce = () => {
    const before = s.inventory.length;
    s.craftSeq = (s.craftSeq ?? 0) + 1;
    s.simTime += 1;
    craftOutput(s, recipe, 1, seed, ev);
    for (const row of s.inventory.slice(before)) if (row.id === recipe.output && typeof row.g === 'number') rolled[row.g as Grade]++;
    s.inventory.length = before; // keep the bag small; the roll is what we measure
    ev.length = 0;
    crafts++;
  };
  snap('fresh (no station)');
  setBench(s, (tier = 1));
  for (; crafts < maxCrafts; ) {
    const rank = profRank(s, craftProf(recipe)!);
    const want = tierFor(rank);
    if (want !== tier) setBench(s, (tier = want));
    const key = `${rank}:${tier}:${Math.floor(s.vitals.level / 5)}`;
    if (key !== lastKey) {
      snap(`rank ${rank} · bench ${tier} · level ${s.vitals.level}`);
      lastKey = key;
    }
    if (rank >= PROF_MAX_RANK && tier === 3 && s.vitals.level >= CRAFT_LEVEL_FULL) break;
    craftOnce();
  }
  snap('full mastery');
  const full = counts();
  for (let i = 0; i < fullSample; i++) {
    rolled = full;
    craftOnce();
  }
  rolled = counts();
  return { family, recipe: recipe.id, crafts: cps[cps.length - 1]!.crafts, checkpoints: cps, full: { n: fullSample, rolled: full, odds: craftOdds(s, recipe).dist } };
}

export function renderMd(runs: FamilyRun[]): string {
  const pct = (d: number[]) => d.map((x) => `${x}`).join(' / ');
  const L: string[] = ['# Mastery curve proof (ITEMS I-C3)', '', 'Generated by `node scripts/mastery-curve.mjs` — do not edit by hand. One crafter per family plays from a fresh character to full mastery through the real craft path (`craftOutput`), upgrading the bench at profession rank 2 and 4. Odds = exact percent per grade (Standard / Fine / Superior / Masterwork / Legendary); rolled = grades actually crafted since the previous row.', ''];
  for (const r of runs) {
    L.push(`## ${r.family} (${r.recipe}) — full mastery after ${r.crafts} crafts`, '', '| step | crafts | rank | bench | level | s | cap | odds % | rolled |', '|---|---|---|---|---|---|---|---|---|');
    for (const c of r.checkpoints) L.push(`| ${c.label} | ${c.crafts} | ${c.rank} | ${c.tier} | ${c.level} | ${c.s} | ${c.cap} | ${pct(c.odds)} | ${pct(c.rolled)} |`);
    const leg = ((100 * r.full.rolled[4]) / r.full.n).toFixed(1);
    L.push('', `Full mastery sample: ${r.full.n} crafts → rolled ${pct(r.full.rolled)} — Legendary ${leg} % (exact odds ${r.full.odds[4]} %).`, '');
  }
  return L.join('\n') + '\n';
}
