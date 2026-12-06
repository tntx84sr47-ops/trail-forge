/* COMBAT CQ3 — owner clarification (coord/QA.md, 2026-12-06): Jacqueline becomes optional; COMBAT checks solo balance.
   The K5 simulator never ticked the companions, so its solo numbers are already "without Jacqueline". This measures her
   share: the same solo Family fight (a child at level 1, aiming worse, rarely dodging) with the AI Jacqueline following
   and soothing (2 calm/s within 6–8 m) vs without her. Without her every boss must still be finished in time; with her
   it may be faster, never required. Hardcore: she hides (a child), so nothing changes. Table: docs/combat/SOLO-JACQUELINE.md. */
import { describe, expect, it } from 'vitest';
import { simBoss } from './b1-balance-sim.ts';
import { BOSS_DEFS } from '../shared/combat/bosses.ts';

const COMBAT_BOSSES = Object.values(BOSS_DEFS).filter((b) => b.driver === 'combat').map((b) => b.id);
const solo = { mode: 'family' as const, level: 1, members: 1, aim: 0.5, dodge: 0.2, cap: 900 };

describe('CQ3 solo without Jacqueline', () => {
  // the dodge / aim rolls make one fight noisy (±15 %): compare the mean over 6 seeds
  const SEEDS = [5, 11, 17, 23, 29, 31];
  const mean = (id: string, jac: boolean) => {
    const rs = SEEDS.map((seed) => simBoss(id, { ...solo, seed, jacqueline: jac }));
    return { finished: rs.every((r) => r.finished), seconds: rs.reduce((a, r) => a + r.seconds, 0) / rs.length, worst: Math.max(...rs.map((r) => r.seconds)), lost: rs.reduce((a, r) => a + r.hpLost + r.itemsLost + r.knockouts, 0) };
  };
  const rows = COMBAT_BOSSES.map((id) => ({ id, off: mean(id, false), on: mean(id, true) }));

  it('every combat boss is finished solo without her (≤ 4 min), no health or items lost', () => {
    for (const r of rows) {
      expect(r.off.finished, r.id).toBe(true);
      expect(r.off.worst, r.id).toBeLessThanOrEqual(240);
      expect(r.off.lost, r.id).toBe(0);
    }
  });

  it('with her a fight is never slower, and she is a help, not a requirement (at most ~45 % faster)', () => {
    const table = rows.map((r) => `| ${r.id} | ${r.off.seconds.toFixed(1)} | ${r.off.worst.toFixed(1)} | ${r.on.seconds.toFixed(1)} | ${Math.round((1 - r.on.seconds / r.off.seconds) * 100)} % |`);
    console.log(['CQ3 solo Family L1', ...table].join('\n'));
    for (const r of rows) {
      expect(r.on.finished, r.id).toBe(true);
      expect(r.on.seconds, r.id).toBeLessThanOrEqual(r.off.seconds * 1.1); // within the noise, never clearly slower
      expect(r.on.seconds, r.id).toBeGreaterThanOrEqual(r.off.seconds * 0.55);
    }
  });

  it('Hardcore: she does not fight, so solo Hardcore is the same with or without her', () => {
    for (const id of ['boss_breakwood', 'boss_tinnik', 'boss_python_king']) {
      const c = { mode: 'hardcore' as const, level: 6, members: 1, dodge: 0.6, cap: 900 };
      expect(simBoss(id, { ...c, jacqueline: true }).seconds).toBeCloseTo(simBoss(id, c).seconds, 6);
    }
  });
});
