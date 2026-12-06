/**
 * G189: turn calendar tags into soft liveops biases (ambience / HUD / lantern week).
 * Pure — vitest-friendly; no Three / DOM.
 */
import {
  activeSeasonalEvents,
  seasonalHasTag,
  type MapId,
  type SeasonalEvent,
} from './seasonal-events.ts';

export type SeasonalBias = {
  /** Extra rain/storm feel while storm_watch is live (0..1). */
  stormBias: number;
  /** Prefer night lantern / fire spots during lantern_week. */
  lanternWeek: boolean;
  /** Harvest market / crop tone (future economy hooks). */
  harvest: boolean;
  /** Top active event for a one-shot toast, or null. */
  headline: SeasonalEvent | null;
};

export function seasonalBias(
  nowMs: number,
  mapId: MapId,
): SeasonalBias {
  const active = activeSeasonalEvents(nowMs, mapId);
  return {
    stormBias: seasonalHasTag(nowMs, mapId, 'storm_watch') ? 0.55 : 0,
    lanternWeek: seasonalHasTag(nowMs, mapId, 'lantern_week'),
    harvest: seasonalHasTag(nowMs, mapId, 'harvest'),
    headline: active[0] ?? null,
  };
}

export function seasonalHeadlineText(
  e: SeasonalEvent,
  locale: 'ru' | 'en',
): string {
  return locale === 'ru' ? e.titleRu : e.titleEn;
}
