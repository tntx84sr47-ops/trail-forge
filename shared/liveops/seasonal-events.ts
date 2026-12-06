/**
 * G177: seasonal liveops event scaffold — calendar overlays on top of wet/dry seasons.
 * Content IDs are hooks for future drops; clients may read tags for ambience/UI without sim changes yet.
 */
export type MapId = 'moontrail' | 'florida';

export type SeasonalEvent = {
  id: string;
  /** Inclusive UTC ms. */
  startMs: number;
  /** Exclusive UTC ms. */
  endMs: number;
  maps: readonly MapId[] | 'all';
  /** Soft tags: lantern_week, harvest, storm_watch, … */
  tags: readonly string[];
  titleRu: string;
  titleEn: string;
};

/** Seed calendar (edit in place for live drops; no code deploy required once wired to CMS). */
export const SEASONAL_EVENTS: readonly SeasonalEvent[] = [
  {
    id: 'lantern_week_2026',
    startMs: Date.UTC(2026, 11, 20), // Dec 20
    endMs: Date.UTC(2027, 0, 3), // Jan 3
    maps: 'all',
    tags: ['lantern_week', 'family'],
    titleRu: 'Неделя фонарей',
    titleEn: 'Lantern Week',
  },
  {
    id: 'florida_storm_watch',
    startMs: Date.UTC(2026, 5, 1),
    endMs: Date.UTC(2026, 8, 1),
    maps: ['florida'],
    tags: ['storm_watch', 'wet'],
    titleRu: 'Сезон штормов',
    titleEn: 'Storm Watch',
  },
  {
    id: 'moontrail_harvest',
    startMs: Date.UTC(2026, 8, 15),
    endMs: Date.UTC(2026, 10, 1),
    maps: ['moontrail'],
    tags: ['harvest'],
    titleRu: 'Урожай Лунной тропы',
    titleEn: 'Moontrail Harvest',
  },
];

export function eventActive(e: SeasonalEvent, nowMs: number, mapId: MapId): boolean {
  if (nowMs < e.startMs || nowMs >= e.endMs) return false;
  if (e.maps === 'all') return true;
  return e.maps.includes(mapId);
}

export function activeSeasonalEvents(
  nowMs: number,
  mapId: MapId,
  catalog: readonly SeasonalEvent[] = SEASONAL_EVENTS,
): SeasonalEvent[] {
  return catalog.filter((e) => eventActive(e, nowMs, mapId));
}

export function seasonalHasTag(nowMs: number, mapId: MapId, tag: string): boolean {
  return activeSeasonalEvents(nowMs, mapId).some((e) => e.tags.includes(tag));
}
