/**
 * WORLD WQ4 A6 — talking to a traveller marks the rumoured place for the map: the host re-checks the talk (a traveller
 * must be beside you), stores rumour:<poi> in `discovered` once (saved, shared by the family), the rumour skips places
 * already found; away from any traveller nothing happens; v1 nothing.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { decodeSaveCode, serializeState } from '../shared/save.ts';
import { travellerAt, travellerPlans, travellerRumour, travellerWhen } from '../shared/world/travellers.ts';

describe('WQ4 A6 rumour marks', () => {
  const c = createHeightContext(42, 'moontrail', 2);
  const plan = travellerPlans(c)[0]!;

  const atTraveller = () => {
    const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
    const t = travellerWhen(plan, 'sit', 'rs:')!;
    g.state.simTime = t;
    const q = travellerAt(plan, t);
    const p = g.state.player.position;
    p.x = q.x + 2;
    p.z = q.z;
    return { g, r: travellerRumour(c, plan, p.x, p.z)! };
  };

  it('beside a traveller: rumour:<id> once, saved; not for a found place', () => {
    const { g, r } = atTraveller();
    expect(r).toBeTruthy();
    expect(g.command({ type: 'travellerTalk' })).toBe(true);
    expect(g.state.discovered).toContain(`rumour:${r.id}`);
    expect(g.command({ type: 'travellerTalk' })).toBe(true);
    expect(g.state.discovered.filter((d) => d === `rumour:${r.id}`)).toHaveLength(1);
    expect(decodeSaveCode(serializeState(g.state))).toContain(`rumour:${r.id}`);
    const b = atTraveller();
    b.g.state.discovered.push(`poi:${b.r.id}`);
    b.g.command({ type: 'travellerTalk' });
    // a found place is no news: the traveller names another one instead
    expect(b.g.state.discovered).not.toContain(`rumour:${b.r.id}`);
    expect(b.g.state.discovered.some((d) => d.startsWith('rumour:'))).toBe(true);
  });

  it('no traveller near → refused; v1 → refused', () => {
    const { g } = atTraveller();
    g.state.player.position.x += 300;
    expect(g.command({ type: 'travellerTalk' })).toBe(false);
    expect(g.state.discovered.some((d) => d.startsWith('rumour:'))).toBe(false);
    const g1 = createGame({ seed: 42, mapId: 'moontrail', worldV: 1 } as never);
    expect(g1.command({ type: 'travellerTalk' })).toBe(false);
  });
});
