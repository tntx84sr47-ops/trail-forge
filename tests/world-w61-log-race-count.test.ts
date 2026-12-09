import { describe, expect, it } from 'vitest';
import { MEDAL_EVERY, medalWin, wonLine } from '../shared/world/log-race.ts';

/** W61 (S-2af7c87): the log-race win line carries the cheer counter from the second win on. */
describe('W61 log race win counter', () => {
  it('first win: the plain cheer; later wins: the count (RU / EN)', () => {
    expect(wonLine(1, true)).toBe('🏁 Ура, бревно позади!');
    expect(wonLine(0, false)).toBe('🏁 You beat the log!');
    expect(wonLine(3, true)).toBe('🏁 Ура, бревно позади! Обогнано брёвен: 3');
    expect(wonLine(12, false)).toBe('🏁 You beat the log! Logs beaten: 12');
    expect(wonLine(Number.NaN, false)).toBe('🏁 You beat the log!');
  });

  it('W62: every 10th log is a wooden medal; the toddler sees no numbers', () => {
    expect(MEDAL_EVERY).toBe(10);
    expect(medalWin(10)).toBe(true);
    expect(medalWin(20)).toBe(true);
    expect(medalWin(9)).toBe(false);
    expect(medalWin(0)).toBe(false);
    expect(wonLine(10, true)).toBe('🏅 Деревянная медаль: 10 брёвен обогнано!');
    expect(wonLine(10, false)).toBe('🏅 A wooden medal: 10 logs beaten!');
    expect(wonLine(11, false)).toBe('🏁 You beat the log! Logs beaten: 11');
    for (const n of [1, 3, 9, 11]) {
      expect(wonLine(n, true, true)).toBe('🏁 Ура!');
      expect(wonLine(n, false, true)).not.toMatch(/\d/);
    }
    expect(wonLine(10, true, true)).toBe('🏅 Ура! Медалька!');
    expect(wonLine(20, false, true)).not.toMatch(/\d/);
  });
});
