/* LEAD P0-1 — boss finish sequence (client/src/combat/boss-finish.ts is pure: no three.js). */
import { describe, it, expect } from 'vitest';
import { BOSS_FINISH_SEC } from '../shared/combat/bosses.ts';
import { FADE_FROM, FADE_TO, Finishes, finishLine, finishScale } from '../client/src/combat/boss-finish.ts';

describe('LEAD P0-1: a finished boss never just vanishes', () => {
  it('the sink-away ends before the shared removal and starts after the fall has settled', () => {
    expect(FADE_TO).toBeLessThan(BOSS_FINISH_SEC);
    expect(FADE_FROM).toBeGreaterThan(5);
    expect(finishScale(0)).toBe(1);
    expect(finishScale(FADE_FROM)).toBe(1);
    expect(finishScale((FADE_FROM + FADE_TO) / 2)).toBeCloseTo(0.5, 5);
    expect(finishScale(FADE_TO)).toBe(0);
    expect(finishScale(BOSS_FINISH_SEC)).toBe(0);
    let last = 1;
    for (let t = FADE_FROM; t <= FADE_TO; t += 0.05) {
      const s = finishScale(t);
      expect(s).toBeLessThanOrEqual(last + 1e-9);
      last = s;
    }
  });
  it('banner and start burst once on the finish, then one fade burst and one end puff', () => {
    const f = new Finishes();
    expect(f.step('b1', 'attack', 3)).toEqual({ banner: false, burst: null, scale: 1 });
    expect(f.step('b1', 'defeated', 0)).toEqual({ banner: true, burst: 'start', scale: 1 });
    const seen: string[] = [];
    for (let t = 0.1; t <= BOSS_FINISH_SEC; t += 0.1) {
      const s = f.step('b1', 'defeated', t);
      expect(s.banner).toBe(false);
      if (s.burst) seen.push(s.burst);
    }
    expect(seen).toEqual(['fade', 'end']);
  });
  it('a phone that arrives late still sees the banner; a new spawn of the same boss starts fresh', () => {
    const f = new Finishes();
    expect(f.step('b1', 'calmed', 10).banner).toBe(true);
    f.keep(new Set());
    expect(f.step('b2', 'idle', 0).banner).toBe(false);
    expect(f.step('b2', 'calmed', 0).banner).toBe(true);
  });
  it('RU/EN finish lines: Family/Classic only calm, Hardcore wins; RU stays gender-neutral', () => {
    expect(finishLine('boss_tinnik', true, 'calmed')).toBe('Успокоили: Тинник, хозяин тины');
    expect(finishLine('boss_tinnik', false, 'calmed')).toBe('Calmed: Tinnik, keeper of the mud');
    expect(finishLine('boss_thorn_queen', true, 'defeated')).toBe('Победа: Королева Шипов');
    expect(finishLine('boss_thorn_queen', false, 'defeated')).toBe('Defeated: The Thorn Queen');
    expect(finishLine('boss_tinnik', true, 'calmed')).not.toMatch(/повержен|убит|kill/i);
  });
});
