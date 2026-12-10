import { describe, expect, it } from 'vitest';
import { safePlate } from '../shared/safe-plate.ts';

describe('P0 S-af6846e safe shield on the name plate', () => {
  it('child: small shield, toddler: big icon-only shield, adults and guests: none, only in Family', () => {
    expect(safePlate('family', 'child')).toBe('shield');
    expect(safePlate('family', 'toddler')).toBe('big');
    expect(safePlate('family', undefined)).toBe('none');
    expect(safePlate('family', 'guest')).toBe('none');
    expect(safePlate('family', 'adult')).toBe('none');
  });
  it('no shield outside a Family room (Hardcore is adults only, Classic has no plate rule)', () => {
    for (const m of ['hardcore', 'classic', undefined]) for (const k of ['child', 'toddler']) expect(safePlate(m, k)).toBe('none');
  });
});
