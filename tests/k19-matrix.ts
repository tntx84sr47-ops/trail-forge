/* COMBAT K19 — the boss encounter matrix after the rematch twists (QUEUE-COMBAT-3).
   Every spawnable boss × mode (Family = Classic rules, Hardcore) × party size 1 / 2 / 4 × meeting (the first one, then
   each rematch twist at the win number that really brings it: twistFor(id, wins)), played by the K5 balance simulator
   (tests/b1-balance-sim.ts). Each cell is graded against the K5 bands (tests/b1-balance.test.ts) and the CQ4-7 promise
   that a twist changes timing only:
   - Family: finishes, never health / items / knock-outs; solo ≤ 240 s, a party ≤ 120 s; a fighting boss (not a
     fixed-count one) takes ≥ 15 s solo; a bigger party is never slower than a smaller one (+5 s slack for the dodge rolls).
   - Hardcore (level 5, 50 % dodge): finishes; solo ≤ 600 s with ≤ 3 knock-outs (retries allowed); a party 20–120 s with
     ≤ 1 knock-out. A rematch's upper time bands grow with its bar (× (1 + REMATCH_STEP · tier), shared/combat/bosses.ts):
     the K5 bands pin the first meeting, and a rematch is meant to be longer by exactly that step.
   Each cell is the median of 3 seeds (the dodge rolls), so one unlucky roll does not colour a cell.
   - A twist: the same cell rules, and not more than +1 knock-out over the first meeting.
   green = all rules hold; amber = finishes and Family stays safe, but a time / knock-out band is missed; red = it does not
   finish, or Family loses health / items / is knocked out. Used by scripts/k19-matrix.mjs and tests/k19-matrix.test.ts. */
import { BOSS_DEFS, REMATCH_STEP, REMATCH_MAX_TIER } from '../shared/combat/bosses.ts';
import { TWISTS, twistFor, type TwistId } from '../shared/combat/rematch-twist.ts';
import { simBoss, SPAWNABLE_BOSSES, type FightResult, type Mode } from './b1-balance-sim.ts';

export const PARTY = [1, 2, 4] as const;
export const MODES: readonly Mode[] = ['family', 'hardcore'];
export type Meeting = 'first' | TwistId;
export const MEETINGS: readonly Meeting[] = ['first', ...TWISTS];
/** Bosses with a fixed number of catches / offers: short by design (as in K5). */
export const FIXED_COUNT = new Set(['boss_captain_soot', 'boss_hermit_crab']);
export const FIGHTERS = SPAWNABLE_BOSSES.filter((id) => BOSS_DEFS[id]!.attacks.length > 0);

export interface Cell {
  id: string;
  mode: Mode;
  party: number;
  meeting: Meeting;
  wins: number;
  r: FightResult;
  grade: 'green' | 'amber' | 'red';
  why: string[];
}

/** The win number (1..3) whose rematch brings `tw` for this boss. */
export function winsFor(id: string, tw: TwistId): number {
  for (let w = 1; w <= TWISTS.length; w++) if (twistFor(id, w) === tw) return w;
  return 1;
}

export const SEEDS = [1, 2, 3] as const;

/** One cell: the median of SEEDS by time (knock-outs: median too; Family health / items: the worst seed). */
export function play(id: string, mode: Mode, party: number, meeting: Meeting): FightResult {
  const wins = meeting === 'first' ? 0 : winsFor(id, meeting);
  const twist = meeting === 'first' ? undefined : meeting;
  const runs = SEEDS.map((seed) =>
    mode === 'family'
      ? simBoss(id, { mode, level: 1, members: party, aim: 0.5, dodge: 0.2, cap: 900, twist, wins, seed })
      : simBoss(id, { mode, level: 5, members: party, dodge: 0.5, cap: 900, twist, wins, seed }),
  );
  const med = (f: (r: FightResult) => number) => runs.map(f).sort((a, b) => a - b)[1]!;
  const worst = (f: (r: FightResult) => number) => Math.max(...runs.map(f));
  return {
    id,
    finished: runs.every((r) => r.finished),
    seconds: med((r) => r.seconds),
    hpLost: mode === 'family' ? worst((r) => r.hpLost) : med((r) => r.hpLost),
    knockouts: mode === 'family' ? worst((r) => r.knockouts) : med((r) => r.knockouts),
    rests: med((r) => r.rests),
    itemsLost: worst((r) => r.itemsLost),
  };
}

/** How much longer a rematch may take than the K5 band (its bar step). */
export const bandMul = (wins: number): number => 1 + REMATCH_STEP * Math.min(REMATCH_MAX_TIER, wins);

export function grade(c: Omit<Cell, 'grade' | 'why'>, first: FightResult | null, smaller: FightResult | null): Pick<Cell, 'grade' | 'why'> {
  const { r, mode, party, id } = c;
  const red: string[] = [];
  const amber: string[] = [];
  if (!r.finished) red.push(`not finished in ${r.seconds} s`);
  if (mode === 'family') {
    if (r.hpLost || r.itemsLost || r.knockouts) red.push(`Family lost health ${r.hpLost} / items ${r.itemsLost} / KO ${r.knockouts}`);
    const cap = Math.round((party === 1 ? 240 : 120) * bandMul(c.wins));
    if (r.finished && r.seconds > cap) amber.push(`${r.seconds} s > ${cap} s`);
    if (party === 1 && FIGHTERS.includes(id) && !FIXED_COUNT.has(id) && r.seconds < 15) amber.push(`${r.seconds} s < 15 s (trivial)`);
  } else {
    if (party === 1) {
      if (r.finished && r.seconds > 600 * bandMul(c.wins)) amber.push(`${r.seconds} s > ${Math.round(600 * bandMul(c.wins))} s`);
      if (r.knockouts > 3) amber.push(`${r.knockouts} KO > 3`);
    } else if (FIGHTERS.includes(id)) {
      const hi = Math.round(120 * bandMul(c.wins));
      if (r.finished && (r.seconds < 20 || r.seconds > hi)) amber.push(`${r.seconds} s outside 20–${hi} s`);
      if (r.knockouts > 1) amber.push(`${r.knockouts} KO > 1`);
    }
  }
  if (smaller && smaller.finished && r.finished && r.seconds > smaller.seconds + 5) amber.push(`slower than the smaller party (${smaller.seconds} s)`);
  if (first && r.knockouts > first.knockouts + 1) amber.push(`twist adds ${r.knockouts - first.knockouts} KO`);
  return red.length ? { grade: 'red', why: [...red, ...amber] } : amber.length ? { grade: 'amber', why: amber } : { grade: 'green', why: [] };
}

export function k19Matrix(ids: readonly string[] = SPAWNABLE_BOSSES): Cell[] {
  const out: Cell[] = [];
  for (const id of ids)
    for (const mode of MODES)
      for (const meeting of MEETINGS) {
        let smaller: FightResult | null = null;
        for (const party of PARTY) {
          const r = play(id, mode, party, meeting);
          const first = meeting === 'first' ? null : out.find((o) => o.id === id && o.mode === mode && o.party === party && o.meeting === 'first')!.r;
          const wins = meeting === 'first' ? 0 : winsFor(id, meeting);
          const base = { id, mode, party, meeting, wins, r };
          out.push({ ...base, ...grade(base, first, smaller) });
          smaller = r;
        }
      }
  return out;
}
