/**
 * LEAD CRAFT-2 6.1 item 6: a child crafting beside a higher-ranked adult is mentored (job clock x1.15, extra trade XP).
 * Rules: needs an online adult within BENCH_REACH who ranks higher in the recipe's trade; no adult / equal rank / far / offline
 * = no bonus; an adult is never mentored; XP stops at the shift cap; nothing is taken or minted.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { PROF_RANK_XP, profXp } from '../shared/professions.ts';
import { MENTOR_MUL, SHIFT_RANK_CAP } from '../shared/shop-work.ts';
import { BENCH_REACH, BENCH_SPEED, benchMentored, benchPeers, benchSpeed, benchXp } from '../shared/bench-mentor.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

const CH: Record<string, string> = { dad: 'hero', kid: 'jacqueline' };
const xp = (s: GameState, pid: string, p: string) => (profXp(s, CH[pid]!) as Record<string, number>)[p] ?? 0;
const setXp = (s: GameState, pid: string, p: string, v: number) => {
  const rec = (s.skills as Record<string, { xp?: Record<string, number> }>)[CH[pid]!]!;
  rec.xp = { ...(rec.xp ?? {}), [p]: v };
};
const RECIPE = 'craft_axe'; // a smith recipe

function room() {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'jacqueline' } as never);
  const s = r.game.state;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  r.place('kid', v.center.x + 1, v.center.z);
  return { r, s, v };
}

describe('bench mentor', () => {
  it('an adult beside the child who ranks higher mentors her: x1.15 clock, extra XP', () => {
    const { s } = room();
    setXp(s, 'dad', 'smith', PROF_RANK_XP[3]!);
    expect(benchPeers(s, 'kid')).toContain('dad');
    expect(benchMentored(s, 'kid', RECIPE)).toBe(true);
    expect(benchSpeed(s, RECIPE, 'kid')).toBe(BENCH_SPEED);
    expect(benchSpeed(s, RECIPE, 'dad')).toBe(1);
  });
  it('no bonus: equal rank, adult unskilled, adult far away, adult is not mentored himself', () => {
    const { r, s, v } = room();
    expect(benchMentored(s, 'kid', RECIPE)).toBe(false); // both rank 0
    setXp(s, 'dad', 'smith', PROF_RANK_XP[2]!);
    setXp(s, 'kid', 'smith', PROF_RANK_XP[2]!);
    expect(benchMentored(s, 'kid', RECIPE)).toBe(false); // equal rank
    setXp(s, 'kid', 'smith', 0);
    expect(benchMentored(s, 'dad', RECIPE)).toBe(false); // an adult is never mentored
    r.place('dad', v.center.x + BENCH_REACH + 3, v.center.z);
    expect(benchMentored(s, 'kid', RECIPE)).toBe(false); // too far
  });
  it('an offline adult does not count', () => {
    const { s } = room();
    setXp(s, 'dad', 'smith', PROF_RANK_XP[3]!);
    (s.players as Record<string, { online?: boolean }>)['dad']!.online = false;
    expect(benchMentored(s, 'kid', RECIPE)).toBe(false);
  });
  it('benchXp adds only the extra part, stops at the shift cap, leaves the adult unchanged', () => {
    const { s } = room();
    setXp(s, 'dad', 'smith', PROF_RANK_XP[4]!);
    const dad0 = xp(s, 'dad', 'smith');
    const ev: GameEvent[] = [];
    expect(benchXp(s, ev, RECIPE, 3, 'kid')).toBe(3 * (MENTOR_MUL - 1));
    expect(xp(s, 'kid', 'smith')).toBe(3 * (MENTOR_MUL - 1));
    expect(xp(s, 'dad', 'smith')).toBe(dad0);
    setXp(s, 'kid', 'smith', PROF_RANK_XP[SHIFT_RANK_CAP]!);
    benchXp(s, ev, RECIPE, 50, 'kid');
    expect(xp(s, 'kid', 'smith')).toBe(PROF_RANK_XP[SHIFT_RANK_CAP]!);
  });
  it('a solo child gets nothing', () => {
    const g = new RoomSim({ seed: 5 });
    g.join('kid', { profile: 'child', char: 'jacqueline' } as never);
    const s = g.game.state;
    expect(benchXp(s, [], RECIPE, 5, 'kid')).toBe(0);
  });
});
