import { describe, expect, it, vi } from 'vitest';
import { equipmentCondition, equipmentIcon } from '../client/src/ui/equipment-art';
import type { Grade } from '../shared/quality';

const language = vi.hoisted(() => ({ current: 'en' }));
vi.mock('../client/src/i18n', () => ({ getLocale: () => language.current }));
vi.mock('../client/src/ui/gicon', () => ({ itemIco: (id: string) => 'original:' + id }));

describe('backpack equipment art', () => {
  const ids = ['axe', 'pick', 'trail_boots', 'ranger_bag'] as const;
  const grades: Grade[] = [0, 1, 2, 3, 4];

  it.each(['en', 'ru'])('selects all twenty frames and labels broken gear in %s', locale => {
    language.current = locale;
    ids.forEach((id, row) => {
      for (const g of grades) {
        const item = { id, g, dur: 0 };
        expect(equipmentIcon(item)).toContain(`background-position:${g * 25}% ${row * 100 / 3}%`);
        expect(equipmentCondition(item, {})).toContain(locale === 'ru' ? 'Сломано' : 'Broken');
      }
    });
  });

  it('uses the saved row condition before the legacy tool condition', () => {
    expect(equipmentCondition({ id: 'pick' }, { pick: 42 })).toContain('42/100');
    expect(equipmentCondition({ id: 'axe', g: 2, dur: 7 }, { axe: 60 })).toContain('7/130');
    expect(equipmentCondition({ id: 'trail_boots', g: 4, dur: 175 }, {})).toContain('175/175');
    expect(equipmentCondition({ id: 'ranger_bag' }, {})).not.toContain('<meter');
  });

  it('keeps the existing resource icon and omits condition for resources', () => {
    expect(equipmentIcon({ id: 'wood' })).toBe('original:wood');
    expect(equipmentCondition({ id: 'wood' }, {})).toBe('');
  });
});
