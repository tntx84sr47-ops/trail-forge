/**
 * WORLD WQ3 H7 — hitching rails (shared/world/horse-hitch.ts): one rail per village and one at the camp, placed once on
 * dry, flat ground clear of the stables and saved; at a rail you tie the horse you ride (you get down), your rope or your
 * nearest own horse; tied horses stand side by side in their slots, drink (stamina comes back faster than loose, water
 * and rest come back) and never wander; away from a rail, a full rail and nothing to tie are refused with a reason;
 * getting on your own tied horse unties it; untying lets it wait; ties are saved; in a room the kid cannot ride or lead
 * dad's tied horse.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import type { GameState, HorseState } from '../shared/types.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { HITCH, hitchedAt, railSlot, rails } from '../shared/world/horse-hitch.ts';
import { leadOf } from '../shared/world/horse-lead.ts';
import { stables } from '../shared/world/stables.ts';
import { waterAt } from '../shared/world/water.ts';
import { createHeightContext } from '../shared/terrain.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));
const own = (s: GameState, me: string, n: number): HorseState[] => {
  const hs = [...s.horses.filter((q) => !q.tamed), ...s.horses.filter((q) => q.tamed)].slice(0, n);
  for (const h of hs) {
    h.tamed = true;
    h.summoned = true;
    Object.assign(horseIdentity(s, h), { owner: me, herd: null, stable: null });
  }
  return hs;
};

function solo() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.2);
  const camp = rails(g.state).find((r) => r.id === 'rail:camp')!;
  return { g, camp };
}

describe('WQ3 H7 hitching rails', () => {
  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: a rail per village and at the camp, on dry flat ground, clear of the stables`, () => {
      const g = createGame({ seed: 7, worldV } as never);
      g.tick(0.2);
      const rs = rails(g.state);
      const c = createHeightContext(7, g.state.mapId, worldV);
      expect(rs.map((r) => r.id).sort()).toEqual([...g.state.villages.map((v) => `rail:${v.id}`), 'rail:camp'].sort());
      for (const r of rs) {
        expect(waterAt(c, r.x, r.z, 1.3).kind).toBe('dry');
        for (const s of stables(g.state)) expect(Math.hypot(s.x - r.x, s.z - r.z)).toBeGreaterThan(9);
        for (const n of g.state.resources) expect(Math.hypot(n.x - r.x, n.z - r.z), `${r.id} vs ${n.id}`).toBeGreaterThan(4);
      }
      const before = JSON.stringify(rs);
      g.tick(5);
      expect(JSON.stringify(rails(g.state))).toBe(before);
    });
  }

  it('tie the ridden horse: you get down, it stands at the rail, drinks faster than loose, never wanders', () => {
    const { g, camp } = solo();
    const me = g.state.activeId;
    const [h, loose] = own(g.state, me, 2);
    const p = g.state.player.position;
    p.x = camp.x + 1;
    p.z = camp.z;
    h!.x = p.x;
    h!.z = p.z + 1;
    h!.mounted = true;
    g.state.player.mounted = true;
    toasts(g);
    expect(g.command({ type: 'horseHitch', on: true })).toBe(true);
    expect(toasts(g)).toContain('toast.hitch_on');
    expect(h!.mounted).toBe(false);
    expect(g.state.player.mounted).toBe(false);
    expect(hitchedAt(g.state, h!.id)).toBe('rail:camp');
    // loose comparison: same stamina, far from any rail
    loose!.x = camp.x + 60;
    loose!.z = camp.z + 60;
    h!.stamina = loose!.stamina = 0;
    const id = horseIdentity(g.state, h!);
    id.care.water = 10;
    p.x += 30; // walk away: it stays
    for (let i = 0; i < 20; i++) g.tick(0.25);
    expect(h!.stamina!).toBeGreaterThan((loose!.stamina ?? 0) + 5);
    const s = railSlot(camp, 0);
    expect(Math.hypot(h!.x - s.x, h!.z - s.z)).toBeLessThan(0.1);
    for (let i = 0; i < 400; i++) g.tick(0.5);
    expect(Math.hypot(h!.x - s.x, h!.z - s.z)).toBeLessThan(0.1);
    expect(id.care.water).toBeGreaterThan(10);
  });

  it('the rope ties up whole; refusals: away from a rail, nothing to tie, a full rail; untie and getting on free it', () => {
    const { g, camp } = solo();
    const me = g.state.activeId;
    const hs = own(g.state, me, 6);
    const p = g.state.player.position;
    // away from a rail
    p.x = camp.x + 50;
    p.z = camp.z + 50;
    expect(g.command({ type: 'horseHitch', on: true })).toBe(false);
    expect(toasts(g)).toContain('toast.hitch_far');
    p.x = camp.x;
    p.z = camp.z + 1;
    // nothing of mine close
    for (const h of g.state.horses) {
      h.x = camp.x + 80;
      h.z = camp.z;
    }
    expect(g.command({ type: 'horseHitch', on: true })).toBe(false);
    expect(toasts(g)).toContain('toast.hitch_none');
    // rope of 3 → all tied, rope empty
    hs.slice(0, 3).forEach((h, i) => {
      h.x = p.x + 1 + i;
      h.z = p.z;
      expect(g.command({ type: 'horseLead', horse: h.id, on: true })).toBe(true);
    });
    expect(g.command({ type: 'horseHitch', on: true })).toBe(true);
    expect(hs.slice(0, 3).every((h) => hitchedAt(g.state, h.id) === 'rail:camp')).toBe(true);
    expect(leadOf(g.state)).toEqual([]);
    // a tied horse cannot be put on the rope
    expect(g.command({ type: 'horseLead', horse: hs[0]!.id, on: true })).toBe(false);
    // one more fits, then the rail is full
    hs[3]!.x = p.x + 2;
    hs[3]!.z = p.z + 2;
    expect(g.command({ type: 'horseHitch', on: true })).toBe(true);
    hs[4]!.x = p.x + 2;
    hs[4]!.z = p.z - 2;
    toasts(g);
    expect(g.command({ type: 'horseHitch', on: true })).toBe(false);
    expect(toasts(g)).toContain('toast.hitch_full');
    expect(HITCH.slots).toBe(4);
    // the save keeps the ties
    const g2 = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    expect(hitchedAt(g2.state, hs[0]!.id)).toBe('rail:camp');
    expect(rails(g2.state).map((r) => r.id)).toEqual(rails(g.state).map((r) => r.id));
    // untie one by chip
    expect(g.command({ type: 'horseHitch', horse: hs[3]!.id, on: false })).toBe(true);
    expect(hitchedAt(g.state, hs[3]!.id)).toBeUndefined();
    // getting on a tied one of yours unties it
    const h0 = hs[0]!;
    p.x = h0.x;
    p.z = h0.z;
    h0.mounted = true;
    g.state.player.mounted = true;
    g.tick(0.1);
    expect(hitchedAt(g.state, h0.id)).toBeUndefined();
    expect(toasts(g)).toContain('toast.hitch_off');
  });

  it('in a room the kid cannot ride or lead dad’s tied horse', () => {
    const r = new RoomSim({ seed: 5 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' } as never);
    const s = r.game.state;
    s.familyMode = true;
    r.game.tick(0.2);
    const camp = rails(s).find((q) => q.id === 'rail:camp')!;
    const [h] = own(s, 'dad', 1);
    r.place('dad', camp.x, camp.z + 1);
    h!.x = camp.x + 1;
    h!.z = camp.z + 1;
    const ok = (who: string, c: object) => (r.command(who, c as never) as unknown as { ok: boolean }).ok;
    expect(ok('dad', { type: 'horseHitch', horse: h!.id, on: true })).toBe(true);
    r.place('kid', h!.x, h!.z);
    expect(ok('kid', { type: 'horseLead', horse: h!.id, on: true })).toBe(false);
    expect(ok('kid', { type: 'horseHitch', horse: h!.id, on: false })).toBe(false);
    // the kid somehow gets on it: put down again, still tied
    h!.mounted = true;
    (s.slices.kid as unknown as GameState).player.mounted = true;
    for (let i = 0; i < 4; i++) r.advance(0.25);
    expect(h!.mounted).toBe(false);
    expect(hitchedAt(s, h!.id)).toBe('rail:camp');
  });
});
