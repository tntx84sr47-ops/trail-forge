import { describe, it, expect } from 'vitest';
import {
  SEASONAL_EVENTS,
  activeSeasonalEvents,
  eventActive,
  seasonalHasTag,
} from '../shared/liveops/seasonal-events.ts';
import { Hub, PROTOCOL, JOIN_MIN_GAP_MS } from '../server/world/hub.ts';

function memStore() {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => m.get(k),
    put: async (k: string, v: string) => void m.set(k, v),
    del: async (k: string) => void m.delete(k),
  };
}

describe('G177 seasonal + light anti-cheat', () => {
  it('activates catalog events by time and map', () => {
    expect(SEASONAL_EVENTS.length).toBeGreaterThanOrEqual(3);
    const lantern = SEASONAL_EVENTS.find((e) => e.id === 'lantern_week_2026')!;
    expect(eventActive(lantern, Date.UTC(2026, 11, 25), 'moontrail')).toBe(true);
    expect(eventActive(lantern, Date.UTC(2026, 5, 1), 'moontrail')).toBe(false);
    const storms = activeSeasonalEvents(Date.UTC(2026, 6, 15), 'florida');
    expect(storms.some((e) => e.id === 'florida_storm_watch')).toBe(true);
    expect(activeSeasonalEvents(Date.UTC(2026, 6, 15), 'moontrail').some((e) => e.id === 'florida_storm_watch')).toBe(
      false,
    );
    expect(seasonalHasTag(Date.UTC(2026, 11, 25), 'florida', 'lantern_week')).toBe(true);
  });

  it('throttles rapid createRoom with join_slow', async () => {
    let clock = 5_000_000;
    let seed = 9;
    const random = (n: number) =>
      Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
    const hub = new Hub(memStore(), { now: () => clock, random });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const c = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    await c.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Host', profile: 'adult', char: 'hero' }));
    await c.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'A' }));
    expect(msgs.some((m) => m.t === 'room')).toBe(true);
    msgs.length = 0;
    // Immediate second create — should hit join_slow (gap < JOIN_MIN_GAP_MS)
    expect(JOIN_MIN_GAP_MS).toBeGreaterThanOrEqual(1000);
    await c.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'B' }));
    expect(msgs.some((m) => m.t === 'error' && (m as { k?: string }).k === 'join_slow')).toBe(true);
    msgs.length = 0;
    clock += JOIN_MIN_GAP_MS + 10;
    await c.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'C', temp: true }));
    // May get room or still be in previous room — at least not join_slow
    expect(msgs.some((m) => m.t === 'error' && (m as { k?: string }).k === 'join_slow')).toBe(false);
  });
});
