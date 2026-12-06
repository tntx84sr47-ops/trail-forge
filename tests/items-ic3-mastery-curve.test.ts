/**
 * ITEMS I-C3 — mastery curve proof (scripts/mastery-curve-core.ts). Owner decision: 75 % Legendary at full mastery.
 * Each craft family plays from a fresh character to full mastery through the real craft path; checks:
 *  - exact odds at full mastery: Legendary 75 % (and the whole MAX anchor 0/2/6/17/75), for every family;
 *  - the grades actually rolled at full mastery match it (4000 crafts, ±2.5 points);
 *  - below full mastery no allowed grade is unreachable by luck: every grade up to the bench cap has odds > 0 once the
 *    crafter has any mastery; grades above the cap are a bench gate (shown in the table), not luck;
 *  - Legendary odds never go down as the crafter progresses; docs/economy/MASTERY-CURVE.md is up to date.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { families, playFamily, renderMd, type FamilyRun } from '../scripts/mastery-curve-core.ts';

const runs: FamilyRun[] = families().map((f) => playFamily(f.family, f.recipe));

describe('I-C3 mastery curve', () => {
  it('covers every craft family that makes graded gear (smith, tailor)', () => {
    expect(runs.map((r) => r.family).sort()).toEqual(['smith', 'tailor']);
  });

  it('full mastery = exactly 75 % Legendary (owner decision), and the rolls agree', () => {
    for (const r of runs) {
      expect(r.full.odds, r.family).toEqual([0, 2, 6, 17, 75]);
      const leg = (100 * r.full.rolled[4]) / r.full.n;
      expect(Math.abs(leg - 75), `${r.family} rolled ${leg}%`).toBeLessThanOrEqual(2.5);
      expect(r.full.rolled.reduce((a, b) => a + b, 0)).toBe(r.full.n);
    }
  });

  it('below full mastery nothing allowed is unreachable by luck alone', () => {
    for (const r of runs)
      for (const c of r.checkpoints) {
        if (c.s <= 0) continue;
        for (let g = 0; g <= c.cap; g++) {
          if (g === 0 && c.s >= 1) continue; // at full mastery Standard is gone by design (MAX anchor)
          expect(c.odds[g]!, `${r.family} ${c.label} grade ${g}`).toBeGreaterThan(0);
        }
        for (let g = c.cap + 1; g <= 4; g++) expect(c.odds[g], `${r.family} ${c.label} above cap`).toBe(0);
      }
  });

  it('Legendary odds never drop while the crafter progresses; full mastery is reached in a finite play', () => {
    for (const r of runs) {
      const leg = r.checkpoints.map((c) => c.odds[4]);
      for (let i = 1; i < leg.length; i++) expect(leg[i]!, `${r.family} step ${i}`).toBeGreaterThanOrEqual(leg[i - 1]!);
      expect(r.checkpoints.at(-1)!.s).toBe(1);
      expect(r.crafts).toBeLessThan(20000);
    }
  });

  it('docs/economy/MASTERY-CURVE.md is up to date (node scripts/mastery-curve.mjs)', () => {
    expect(readFileSync('docs/economy/MASTERY-CURVE.md', 'utf8')).toBe(renderMd(runs));
  });
});
