/**
 * WORLD WQ4 A4 — talk with a road traveller (travellerTalk): on the way out they name the far village and the road
 * metres still to go, which shrink as they walk; on the way back they name the home village; resting in a village they
 * say 0 m; after a stop at a spring / bench they mention it, with the metres from the listener.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { roadsideSights } from '../shared/world/roadside.ts';
import { travellerAt, travellerPlans, travellerTalk, travellerWhen } from '../shared/world/travellers.ts';

describe('WQ4 A4 traveller talk', () => {
  const c = createHeightContext(7, 'moontrail', 2);
  const p = travellerPlans(c)[0]!;
  const tAt = (u: number): number => u - p.phase; // clock time for cycle time u

  it('going: far village, metres shrink, back home on the return leg, 0 while resting', () => {
    const a = travellerTalk(c, p, tAt(1), 0, 0);
    expect(a.going).toBe(p.to);
    expect(a.from).toBe(p.from);
    expect(a.m).toBeGreaterThan(p.length * 0.8);
    const b = travellerTalk(c, p, tAt(200), 0, 0);
    expect(b.going).toBe(p.to);
    expect(b.m).toBeLessThan(a.m);
    const rest = p.segs.find((s) => s.at === p.to)!;
    const r = travellerTalk(c, p, tAt(rest.t0 + rest.dur / 2), 0, 0);
    expect(r).toMatchObject({ going: p.to, m: 0 });
    const back = travellerTalk(c, p, tAt(rest.t0 + rest.dur + 30), 0, 0);
    expect(back.going).toBe(p.from);
    expect(back.from).toBe(p.to);
    expect(back.m).toBeGreaterThan(p.length * 0.8);
  });

  it('mentions the last sight stopped at, with metres from the listener', () => {
    const t = travellerWhen(p, 'sit', 'rs:')!;
    const q = travellerAt(p, t);
    const here = travellerTalk(c, p, t, q.x, q.z);
    expect(here.passed?.id).toBe(q.at);
    expect(here.passed?.kind).toBe('bench');
    expect(here.passed!.m).toBeLessThan(3);
    const later = travellerTalk(c, p, t + 120, travellerAt(p, t + 120).x, travellerAt(p, t + 120).z);
    const sg = roadsideSights(c).find((s) => s.id === later.passed?.id);
    expect(sg).toBeTruthy();
    expect(later.passed!.m).toBeGreaterThan(20);
    expect(travellerTalk(c, p, tAt(1), 0, 0).passed).toBeNull();
  });
});
