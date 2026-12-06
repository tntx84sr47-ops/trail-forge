/**
 * G206: short liveops chip copy from calendar bias (HUD under minimap).
 */
import type { SeasonalBias } from './seasonal-bias.ts';

export type LiveopsChipKind = 'harvest' | 'lantern' | 'storm' | 'event';

export type LiveopsChip = {
  kind: LiveopsChipKind;
  textRu: string;
  textEn: string;
  /** Stable UI dirty-check. */
  sig: string;
};

/** Prefer harvest → lantern → storm → headline event. */
export function seasonalLiveopsChip(bias: SeasonalBias): LiveopsChip | null {
  if (bias.harvest) {
    return {
      kind: 'harvest',
      textRu: 'Урожай — рынок щедрее',
      textEn: 'Harvest — better market',
      sig: 'harvest',
    };
  }
  if (bias.lanternWeek) {
    return {
      kind: 'lantern',
      textRu: 'Неделя фонарей',
      textEn: 'Lantern week',
      sig: 'lantern',
    };
  }
  if (bias.stormBias > 0) {
    return {
      kind: 'storm',
      textRu: 'Штормовой дозор',
      textEn: 'Storm watch',
      sig: 'storm',
    };
  }
  if (bias.headline) {
    return {
      kind: 'event',
      textRu: bias.headline.titleRu,
      textEn: bias.headline.titleEn,
      sig: `event:${bias.headline.id}`,
    };
  }
  return null;
}

export function liveopsChipText(chip: LiveopsChip, locale: 'ru' | 'en'): string {
  return locale === 'ru' ? chip.textRu : chip.textEn;
}
