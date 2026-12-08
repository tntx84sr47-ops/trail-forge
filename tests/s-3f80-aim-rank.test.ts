// S-3f80030: a short «your aim improved» line at each marksman rank (client/src/combat/aim-rank.ts).
import { describe, it, expect } from 'vitest';
import { AimRankTip, aimRankLine, aimRankStats } from '../client/src/combat/aim-rank.ts';
import type { GameState } from '../shared/types.ts';

const st = (activeId = 'hero', panel: string | null = null) => ({ activeId, panel }) as unknown as GameState;

describe('S-3f80030 «your aim improved»', () => {
  it('RU / EN line with the rank, a different line at 5/5', () => {
    expect(aimRankLine(2, false)).toBe('Your aim improved (marksman 2/5): tighter sling throws, faster bow draw');
    expect(aimRankLine(1, true)).toBe('Прицел стал точнее (меткость 1/5): праща бьёт кучнее, лук натягивается быстрее');
    expect(aimRankLine(5, false)).toMatch(/best aim \(marksman 5\/5\)/);
    expect(aimRankLine(5, true)).toMatch(/Лучший прицел \(меткость 5\/5\)/);
  });

  it('says once per new rank, after the panel closes and the banner is free; baseline on first frame, switch, respec', () => {
    const said: string[] = [];
    const say = (x: string) => void said.push(x);
    const tip = new AimRankTip();
    const n0 = aimRankStats.shown;
    expect(tip.tick(st(), 2, false, say, false)).toBeNull(); // first frame: an old save with rank 2 says nothing
    expect(tip.tick(st('hero', 'skills'), 3, false, say, false)).toBeNull(); // learned in the panel: waits
    expect(tip.tick(st(), 3, false, say, true)).toBeNull(); // banner busy: waits
    expect(tip.tick(st(), 3, false, say, false)).toMatch(/marksman 3\/5/);
    expect(tip.tick(st(), 3, false, say, false)).toBeNull(); // once
    expect(tip.tick(st('hero', 'skills'), 4, false, say, false)).toBeNull();
    expect(tip.tick(st('hero', 'skills'), 5, false, say, false)).toBeNull(); // two ranks in one visit: one line, the last
    expect(tip.tick(st(), 5, true, say, false)).toMatch(/меткость 5\/5/);
    expect(tip.tick(st(), 0, false, say, false)).toBeNull(); // respec: new baseline
    expect(tip.tick(st('jacqueline'), 1, false, say, false)).toBeNull(); // switched member: her rank is the baseline
    expect(tip.tick(st('jacqueline'), 2, false, say, false)).toMatch(/2\/5/);
    expect(said).toHaveLength(3);
    expect(aimRankStats.shown - n0).toBe(3);
  });
});
