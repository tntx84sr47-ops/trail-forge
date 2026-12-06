/* COMBAT CQ3-2 — level × weapon grade in Hardcore, measured (docs/combat/CQ3-GEAR.md): no linear damage inflation.
   Solo, dodging 60 %, the K5 simulator; mean of 3 seeds. Guards: the level factor grows ever slower; a legendary
   weapon helps (≤ 25 % faster) but never decides; at level 60 with a legendary axe no fighting boss falls in under 20 s. */
import { describe, expect, it } from 'vitest';
import { simBoss } from './b1-balance-sim.ts';
import { BOSS_DEFS } from '../shared/combat/bosses.ts';
import { meleeLevelMul } from '../shared/combat/strike.ts';

// fighting bosses with a health bar race (fixed-count / calm-only / puzzle bosses excluded)
const SKIP = new Set(['boss_soot_murk', 'boss_white_elk', 'boss_dark_deer', 'boss_hermit_crab', 'boss_captain_soot']);
const FIGHTERS = Object.values(BOSS_DEFS).filter((b) => b.driver === 'combat' && b.attacks.length && !SKIP.has(b.id)).map((b) => b.id);
const t = (id: string, level: number, axeGrade: number) =>
  [5, 11, 17].map((seed) => simBoss(id, { mode: 'hardcore', level, members: 1, dodge: 0.6, cap: 900, seed, axeGrade }).seconds).reduce((a, b) => a + b, 0) / 3;

describe('CQ3-2 level × grade (Hardcore, solo)', () => {
  it('the level factor grows ever slower (diminishing, not linear)', () => {
    const m = (l: number) => meleeLevelMul(l);
    const slope = (a: number, b: number) => (m(b) - m(a)) / (b - a); // gain per level
    expect(slope(1, 10)).toBeGreaterThan(slope(10, 30)); // the first levels count most
    expect(slope(10, 30)).toBeGreaterThan(slope(30, 60));
    expect(slope(30, 60)).toBeGreaterThan(slope(60, 100));
    expect(m(100) / m(60)).toBeLessThan(1.15);
    expect(m(100)).toBeLessThan(5);
  });

  it('a legendary axe is faster but never decides (≤ 25 % less time); level 60 + legendary still ≥ 20 s per boss', () => {
    const rows: string[] = [];
    for (const id of FIGHTERS) {
      const c1 = t(id, 1, 0);
      const l1 = t(id, 1, 4);
      const c60 = t(id, 60, 0);
      const l60 = t(id, 60, 4);
      rows.push(`| ${id} | ${c1.toFixed(0)} | ${l1.toFixed(0)} | ${c60.toFixed(0)} | ${l60.toFixed(0)} |`);
      expect(l1, id).toBeLessThanOrEqual(c1);
      expect(l1, id).toBeGreaterThanOrEqual(c1 * 0.75);
      expect(l60, id).toBeGreaterThanOrEqual(c60 * 0.7);
      expect(l60, id).toBeGreaterThanOrEqual(20);
    }
    console.log(['| boss | L1 common | L1 legendary | L60 common | L60 legendary |', ...rows].join('\n'));
  });
});
