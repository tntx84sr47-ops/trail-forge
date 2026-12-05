/**
 * ITEMS I8: professions learned by doing (smith, tailor, woodcutter, miner, forager) on top of the K7 skill points.
 * Rank effects on craft odds (profession input, weight .45) and on gathering (that resource only); respec keeps them.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { addItem } from '../shared/inventory.ts';
import { craftOdds } from '../shared/repair.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { sanitizeSkills } from '../shared/skills.ts';
import {
  GATHER_PROF, PROF_RANK_XP, craftProf, profGatherMul, profRank, profXp, rankFromXp,
} from '../shared/professions.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

const rec = (id: string) => RECIPES.find((r) => r.id === id)!;
const setXp = (s: GameState, id: string, xp: Record<string, number>) => ((s.skills[id] as { xp?: object }).xp = { ...xp });
function benchGame(seed = 3) {
  const g = createGame({ seed });
  const s = g.state;
  const p = s.player.position;
  s.builds.push({ uid: 'b_wb', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as never);
  s.vitals.level = 10;
  return g;
}

describe('I8 profession data', () => {
  it('ranks 0..5 at fixed, rising thresholds; experience is capped (finite)', () => {
    expect(PROF_RANK_XP.length).toBe(6);
    for (let i = 1; i < PROF_RANK_XP.length; i++) expect(PROF_RANK_XP[i]!).toBeGreaterThan(PROF_RANK_XP[i - 1]!);
    expect(rankFromXp(0)).toBe(0);
    expect(rankFromXp(PROF_RANK_XP[1]! - 1)).toBe(0);
    expect(rankFromXp(PROF_RANK_XP[1]!)).toBe(1);
    expect(rankFromXp(1e9)).toBe(5);
    expect(craftProf(rec('craft_axe'))).toBe('smith');
    expect(craftProf(rec('craft_trail_boots'))).toBe('tailor');
    expect(craftProf(rec('craft_bread'))).toBe('forager');
    expect(craftProf(rec('craft_plank'))).toBe('smith');
    expect(GATHER_PROF).toEqual({ tree: 'woodcutter', stone: 'miner', scrap: 'miner', fiber: 'forager' });
  });
});

describe('I8 crafting', () => {
  it('crafting an axe trains the smith (not the tailor); a rank-up toasts once', () => {
    const g = benchGame();
    const s = g.state;
    setXp(s, 'hero', { smith: PROF_RANK_XP[1]! - 1 });
    const r = rec('craft_axe');
    for (const [id, n] of Object.entries(r.cost)) addItem(s.inventory, id as never, (n ?? 0) * 3);
    g.drainEvents();
    g.command({ type: 'craft', recipeId: 'craft_axe' } as never);
    for (let i = 0; i < 400; i++) g.tick(0.05);
    expect(profXp(s).smith).toBeGreaterThanOrEqual(PROF_RANK_XP[1]!);
    expect(profXp(s).tailor ?? 0).toBe(0);
    const up = (g.drainEvents() as GameEvent[]).filter((e) => e.type === 'toast' && (e as { key: string }).key === 'toast.prof_up_smith');
    expect(up.length).toBe(1);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('smith rank raises tool odds, tailor rank clothes odds; max with the K7 branch, so old builders lose nothing', () => {
    const g = benchGame();
    const s = g.state;
    const axe = rec('craft_axe');
    const boots = rec('craft_trail_boots');
    const base = craftOdds(s, axe).s;
    setXp(s, 'hero', { smith: PROF_RANK_XP[5]! });
    expect(craftOdds(s, axe).s).toBeGreaterThan(base);
    expect(craftOdds(s, boots).s).toBe(craftOdds(benchGame().state, boots).s);
    // builder 5 + smith 0 = smith 5 + builder 0 = builder 5 + smith 5 (the profession input is capped at 1)
    const a = benchGame().state;
    a.skills.hero!.builder = 5;
    const b = benchGame().state;
    setXp(b, 'hero', { smith: PROF_RANK_XP[5]! });
    const c = benchGame().state;
    c.skills.hero!.builder = 5;
    setXp(c, 'hero', { smith: PROF_RANK_XP[5]! });
    expect(craftOdds(a, axe).s).toBe(craftOdds(b, axe).s);
    expect(craftOdds(c, axe).s).toBe(craftOdds(a, axe).s);
    const t = benchGame().state;
    setXp(t, 'hero', { tailor: PROF_RANK_XP[3]! });
    expect(craftOdds(t, boots).s).toBeGreaterThan(craftOdds(benchGame().state, boots).s);
  });
});

describe('I8 gathering', () => {
  /** Chop/mine `sec` seconds at one node; returns units taken from the node and the state. */
  function work(kind: 'tree' | 'stone', xp: Record<string, number>, sec = 12) {
    const G = globalThis as { __TF_INSTANT_DROPS?: boolean };
    G.__TF_INSTANT_DROPS = true;
    const g = createGame({ seed: 11 });
    const s = g.state;
    s.familyMode = false;
    s.labor.max = s.labor.points = 1e9;
    setXp(s, 'hero', xp);
    const node = s.resources.find((r) => r.kind === kind && r.hp > 0)!;
    node.hp = node.maxHp = 1e5;
    for (const r of s.resources) if (r !== node) r.x += 900;
    s.player.position.x = node.x + 1;
    s.player.position.z = node.z;
    const tool = kind === 'tree' ? 'axe' : 'pick';
    s.hotbar = [tool, null, null, null, null, null];
    s.hotbarIndex = 0;
    s.toolDurability[tool] = 1e9;
    s.companion.carried = true;
    for (let t = 0; t < sec; t += 0.05) {
      g.command({ type: 'action' });
      g.tick(0.05);
      s.vitals.hunger = s.vitals.thirst = s.vitals.stamina = 100;
    }
    G.__TF_INSTANT_DROPS = false;
    return { taken: 1e5 - node.hp, s };
  }
  it('gathering trees trains the woodcutter only; stone trains the miner', () => {
    const t = work('tree', {});
    expect(t.taken).toBeGreaterThan(0);
    expect(profXp(t.s).woodcutter).toBe(t.taken);
    expect(profXp(t.s).miner ?? 0).toBe(0);
    const m = work('stone', {});
    expect(profXp(m.s).miner).toBe(m.taken);
    expect(profXp(m.s).woodcutter ?? 0).toBe(0);
  });
  it('a rank 5 woodcutter chops faster (+25 %) but mines stone at the normal speed', () => {
    const top = { woodcutter: PROF_RANK_XP[5]! };
    expect(work('tree', top, 30).taken).toBeGreaterThan(work('tree', {}, 30).taken);
    expect(work('stone', top, 30).taken).toBe(work('stone', {}, 30).taken);
    const s = createGame({ seed: 1 }).state;
    setXp(s, 'hero', top);
    expect(profGatherMul(s, 'tree')).toBeCloseTo(1.25, 9);
    expect(profGatherMul(s, 'stone')).toBe(1);
    expect(profGatherMul(s, 'carcass')).toBe(1);
  });
});

describe('I8 members, respec, saves', () => {
  it('every family member has their own professions; respec refunds points and keeps professions', () => {
    const g = benchGame();
    const s = g.state;
    setXp(s, 'jacqueline', { tailor: PROF_RANK_XP[2]! });
    setXp(s, 'hero', { smith: PROF_RANK_XP[4]! });
    expect(profRank(s, 'tailor', 'jacqueline')).toBe(2);
    expect(profRank(s, 'tailor', 'hero')).toBe(0);
    g.command({ type: 'spendSkill', branch: 'builder' } as never);
    expect(s.skills.hero!.builder).toBe(1);
    g.command({ type: 'resetSkills' } as never);
    expect(s.skills.hero!.builder).toBe(0);
    expect(profRank(s, 'smith')).toBe(4);
  });
  it('professions survive save → load; bad values are cleaned, unknown ones dropped', () => {
    const g = benchGame();
    const s = g.state;
    setXp(s, 'hero', { smith: 50, miner: 12 });
    const g2 = createGame({ seed: 3 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    expect(profXp(g2.state)).toEqual({ smith: 50, miner: 12 });
    const clean = sanitizeSkills({ hero: { builder: 2, xp: { smith: 'x', miner: -3, tailor: 1e12, laser: 5, forager: 7.9 } } });
    expect(clean.hero).toEqual({ builder: 2, tracker: 0, trader: 0, farmer: 0, xp: { tailor: PROF_RANK_XP[5], forager: 7 } });
    expect(sanitizeSkills({ hero: { builder: 1 } }).hero!.xp).toBeUndefined();
  });
});
