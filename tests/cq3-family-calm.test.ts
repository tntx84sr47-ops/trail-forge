/* S-4c02f7f — the Family / Classic twin of CQ3-2 (docs/combat/CQ3-GEAR.md): how long a boss takes to calm for a child at
   level 1 (aims worse: 50 % of nets land) and for an adult at level 60 (80 % land), solo and as a pair, K5 simulator, mean of
   8 seeds (3 seeds were too noisy: the simulator's RNG also takes the level). Guards: no level wall in Family (L60 at the
   same aim is at most 20 % faster), an adult's better aim never trivialises a boss (≥ 45 % of the child's time), the child
   alone always finishes within the cap, and a pair is never slower than the child alone. */
import { describe, expect, it } from 'vitest';
import { simBoss } from './b1-balance-sim.ts';
import { BOSS_DEFS } from '../shared/combat/bosses.ts';

const SKIP = new Set(['boss_soot_murk', 'boss_white_elk', 'boss_dark_deer', 'boss_hermit_crab', 'boss_captain_soot']);
const FIGHTERS = Object.values(BOSS_DEFS).filter((b) => b.driver === 'combat' && b.attacks.length && !SKIP.has(b.id)).map((b) => b.id);
const CAP = 1200;
const SEEDS = [5, 11, 17, 23, 29, 31, 37, 41];
const t = (id: string, level: number, aim: number, members = 1) => {
  const r = SEEDS.map((seed) => simBoss(id, { mode: 'family', level, members, aim, dodge: 0.5, cap: CAP, seed }));
  return { s: r.reduce((a, b) => a + b.seconds, 0) / SEEDS.length, done: r.every((x) => x.finished) };
};

describe('S-4c02f7f Family calm: child L1 vs adult L60', () => {
  it('no level wall in Family; a child finishes alone; a pair is never slower', () => {
    const rows: string[] = [];
    for (const id of FIGHTERS) {
      const child = t(id, 1, 0.5);
      const childL60 = t(id, 60, 0.5);
      const adult = t(id, 60, 0.8);
      const pair = t(id, 1, 0.65, 2); // two members at one level in the simulator: L1 and the pair's mean aim
      rows.push(`| ${id} | ${child.s.toFixed(0)} | ${childL60.s.toFixed(0)} | ${adult.s.toFixed(0)} | ${pair.s.toFixed(0)} |`);
      expect(child.done, `${id}: a child calms it alone`).toBe(true);
      expect(childL60.s, `${id}: no level wall (L60 at the same aim ≤ 20 % faster)`).toBeGreaterThanOrEqual(child.s * 0.8);
      expect(adult.s, `${id}: an adult never trivialises it (≥ 45 % of the child's time)`).toBeGreaterThanOrEqual(child.s * 0.45);
      expect(pair.s, `${id}: a pair is never slower than the child alone`).toBeLessThanOrEqual(child.s);
    }
    console.log(['| boss | child L1 (aim 50 %), s | L60 same aim, s | adult L60 (aim 80 %), s | pair L1 (aim 65 %), s |', ...rows].join('\n'));
  });
});
