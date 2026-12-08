import { describe, expect, it } from 'vitest';
import { wonLine } from '../shared/world/log-race.ts';

/** W61 (S-2af7c87): the log-race win line carries the cheer counter from the second win on. */
describe('W61 log race win counter', () => {
  it('first win: the plain cheer; later wins: the count (RU / EN)', () => {
    expect(wonLine(1, true)).toBe('🏁 Ура, бревно позади!');
    expect(wonLine(0, false)).toBe('🏁 You beat the log!');
    expect(wonLine(3, true)).toBe('🏁 Ура, бревно позади! Обогнано брёвен: 3');
    expect(wonLine(12, false)).toBe('🏁 You beat the log! Logs beaten: 12');
    expect(wonLine(Number.NaN, false)).toBe('🏁 You beat the log!');
  });
});
