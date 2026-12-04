/**
 * ITEMS B2 — PROGRESSION-2 integration: legacy save migration (fraction kept, never minted), no refill abuse, all slices,
 * and a measured cohort simulation (novice / mid / endgame) through the real game loop: XP/hour and wood/hour by level.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { createGame, serializeState, deserializeSave, applySaveBlob, levelStats } from '../shared/index.ts';
import { levelPower, requiredXp, xpAtLevel } from '../shared/progression.ts';
import { carryCapacity } from '../shared/weight.ts';
import { skillPointsFree } from '../shared/skills.ts';

describe('B2 save migration', () => {
  it('a legacy level-30 save keeps its fraction (288/576 → 491/982), idempotent, maxima follow levelPower', () => {
    const g = createGame({ seed: 2 });
    Object.assign(g.state.vitals, { level: 30, xp: 288, xpToNext: 576, hp: 380 });
    const code = serializeState(g.state);
    const g2 = createGame({ seed: 2 });
    applySaveBlob(g2.state, deserializeSave(code)!);
    expect([g2.state.vitals.level, g2.state.vitals.xp, g2.state.vitals.xpToNext]).toEqual([30, 491, 982]);
    expect(g2.state.vitals.maxHp).toBe(390);
    expect(g2.state.vitals.hp).toBe(380); // actual HP kept, not refilled
    applySaveBlob(g2.state, deserializeSave(serializeState(g2.state))!);
    expect([g2.state.vitals.level, g2.state.vitals.xp, g2.state.vitals.xpToNext]).toEqual([30, 491, 982]);
  });
  it('room snapshot restore normalizes offline members too', () => {
    const g = createGame({ seed: 2 });
    const raw = JSON.parse(g.serialize());
    raw.state.vitals = { ...raw.state.vitals, level: 10, xp: 100, xpToNext: 216 };
    raw.state.slices = { kid: { ...JSON.parse(JSON.stringify(raw.state)), vitals: { ...raw.state.vitals, level: 12, xp: 126, xpToNext: 252 } } };
    const g2 = createGame({ seed: 2 });
    expect(g2.deserialize(JSON.stringify(raw))).toBe(true);
    expect(g2.state.vitals.xpToNext).toBe(requiredXp(10));
    expect(g2.state.vitals.xp).toBe(Math.floor((100 * requiredXp(10)) / 216));
    const kid = g2.state.slices.kid!.vitals;
    expect(kid.xpToNext).toBe(requiredXp(12));
    expect(kid.xp).toBe(Math.floor((126 * requiredXp(12)) / 252));
  });
  it('skill points never exceed what can still be learned (no unspendable points)', () => {
    const g = createGame({ seed: 2 });
    g.state.vitals.level = 150;
    expect(skillPointsFree(g.state, g.state.player.id)).toBe(20);
  });
});

/** Measured with the real game loop: hold Action on a tree for `sec` seconds; instant drops so the bag counts the wood. */
function measure(level: number, sec = 60) {
  const G = globalThis as { __TF_INSTANT_DROPS?: boolean };
  G.__TF_INSTANT_DROPS = true;
  const g = createGame({ seed: 11 });
  const v = g.state.vitals;
  v.level = level;
  v.xp = 0;
  v.xpToNext = requiredXp(level);
  const st = levelStats(level);
  v.maxStamina = v.stamina = st.maxStamina;
  g.state.labor.max = g.state.labor.points = 1e9; // isolate the level curve from labor points
  const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
  tree.hp = tree.maxHp = 1e6;
  for (const r of g.state.resources) if (r !== tree) r.x += 900;
  g.state.player.position.x = tree.x + 1;
  g.state.player.position.z = tree.z;
  g.state.hotbar = ['axe', null, null, null, null, null];
  g.state.hotbarIndex = 0;
  g.state.toolDurability.axe = 1e9;
  const wood0 = g.state.inventory.find((r) => r.id === 'wood')?.qty ?? 0;
  const xp0 = xpAtLevel(v.level) + v.xp;
  for (let t = 0; t < sec; t += 0.05) {
    g.command({ type: 'action' });
    g.tick(0.05);
    v.hunger = v.thirst = 100;
  }
  G.__TF_INSTANT_DROPS = false;
  const wood = (g.state.inventory.find((r) => r.id === 'wood')?.qty ?? 0) - wood0;
  const xp = xpAtLevel(v.level) + v.xp - xp0;
  return { xpH: (xp / sec) * 3600, woodH: (wood / sec) * 3600 };
}

const table: string[] = [];
afterAll(() => {
  if (table.length) console.log(['PROGRESSION-2 cohorts (measured, wood chopping, basic axe, real loop):', ...table].join('\n'));
});

describe('B2 cohort simulation (novice 1/5, mid 15/30, endgame 150; owner: 150 clearly stronger, not dominating)', () => {
  it('XP/hour and wood/hour grow with level, with diminishing returns; level 150 is reachable but long', () => {
    const lv = [1, 5, 15, 30, 150];
    const m = Object.fromEntries(lv.map((l) => [l, measure(l)]));
    for (const l of lv) {
      const p = levelPower(l);
      table.push(
        `L${l}: ${Math.round(m[l]!.xpH)} XP/h, ${Math.round(m[l]!.woodH)} wood/h, HP ${p.maxHp.toFixed(1)}, carry ${carryCapacity(l).toFixed(1)} kg, ` +
          `hours to next ${(requiredXp(l) / m[l]!.xpH).toFixed(2)}`,
      );
    }
    // monotone throughput
    for (let i = 1; i < lv.length; i++) expect(m[lv[i]!]!.woodH).toBeGreaterThanOrEqual(m[lv[i - 1]!]!.woodH);
    expect(m[150]!.woodH / m[1]!.woodH).toBeGreaterThan(2);
    // diminishing: the 15→150 gain per level is far smaller than the 1→15 gain per level
    expect((m[150]!.woodH - m[15]!.woodH) / 135).toBeLessThan((m[15]!.woodH - m[1]!.woodH) / 14);
    // time to 150 measured at the average of mid and endgame rates — long but finite (no promise, recorded for tuning)
    const hours = xpAtLevel(150) / ((m[30]!.xpH + m[150]!.xpH) / 2);
    table.push(`chopping-only hours 1→150 ≈ ${hours.toFixed(0)} (XP 746,774)`);
    expect(hours).toBeGreaterThan(20);
    expect(hours).toBeLessThan(2000);
  });
  it('level 150 is significantly stronger than 1/5/15 but bounded (no server domination from levels alone)', () => {
    const p = (l: number) => levelPower(l);
    for (const low of [1, 5, 15]) {
      expect(p(150).maxHp / p(low).maxHp).toBeGreaterThan(1.5);
      expect(p(150).gatherSpeed * p(150).gatherYield).toBeGreaterThan(p(low).gatherSpeed * p(low).gatherYield);
    }
    const inf = p(1e9);
    expect(inf.maxHp).toBeLessThan(650);
    expect(inf.pvpHp * inf.pvpDamage).toBeLessThan(2.7);
    expect(p(150).pvpHp * p(150).pvpDamage).toBeLessThan(2.3);
    expect(carryCapacity(1e9)).toBeLessThan(650.01); // E1: owner points up to 500 kg at L150, then bounded +150
  });
});

describe('B2 old save fixture (real save code from main 0174c11, before ITEMS B1/B2)', () => {
  it('loads: level/fraction kept, gear becomes full-condition instances, crate untouched, nothing lost', async () => {
    const fs = await import('node:fs');
    const code = fs.readFileSync(new URL('./fixtures/items-legacy-save-0174c11.txt', import.meta.url), 'utf8');
    const g = createGame({ seed: 9 });
    applySaveBlob(g.state, deserializeSave(code)!);
    const v = g.state.vitals;
    expect([v.level, v.xp, v.xpToNext]).toEqual([30, 491, 982]);
    expect(v.hp).toBe(300);
    const vests = g.state.inventory.filter((r) => r.id === 'hide_vest');
    expect(vests.length).toBe(2);
    for (const r of vests) expect([r.g, r.dur, typeof r.uid]).toEqual([0, 100, 'string']);
    const bag = g.state.inventory.find((r) => r.id === 'ranger_bag')!;
    expect([bag.g, bag.dur, typeof bag.uid]).toEqual([3, 77, 'string']);
    expect(g.state.equipment.feet).toBe('trail_boots');
    expect(g.state.equipQ!.feet!.dur).toBe(100);
    const crate = g.state.builds.find((b) => b.uid === 'cx')!;
    expect(crate.store!.slots).toEqual([{ id: 'wood', qty: 12 }, { id: 'hide_vest', qty: 1 }]);
    const uids = g.state.inventory.filter((r) => r.uid).map((r) => r.uid);
    expect(new Set(uids).size).toBe(uids.length);
  });
});
