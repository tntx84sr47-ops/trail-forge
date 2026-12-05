/* T-36 WE10c, COMBAT part ("the frame field on the online client"): earthworks reach the phones through the room's normal
   frames — no separate field is needed. `state.terrainDelta` tiles are base64 strings, so the wire's number rounding never
   touches them; a phone that applies every frame holds the exact delta the server committed, and a late joiner gets it
   in its snapshot. The client-side `terrain.applyDelta` call stays with WORLD / Grok (docs/requests.md WE10b D). */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
import { DELTA_POSTS, decodeTile, emptyDelta, encodeTile, type TerrainDelta } from '../shared/world/terrain-delta.ts';
import type { Json } from '../shared/index.ts';

const td = (j: Json): TerrainDelta | undefined => (j as unknown as { terrainDelta?: TerrainDelta }).terrainDelta;

function terrace(rev: number, cm: number, keys: string[]): TerrainDelta {
  const d = emptyDelta();
  d.rev = rev;
  for (const k of keys) {
    const g = new Int16Array(DELTA_POSTS * DELTA_POSTS);
    for (let i = 0; i < g.length; i++) g[i] = cm + (i % 7) * 3 - 9; // uneven centimetres, survives no rounding by accident
    d.tiles[k] = encodeTile(g);
  }
  return d;
}

describe('earthworks over the room wire', () => {
  it('a committed delta (and a later one) arrives byte-exact on a phone that applies every frame; a late joiner gets it too', () => {
    const r = new RoomSim({ seed: 11, worldV: 2 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    let rep = r.addViewer('ann').state as Json;
    const step = () => {
      r.advance(0.25);
      r.takeEvents();
      const w = r.frame('ann');
      if (w) rep = applyWire(rep, w);
    };
    for (let k = 0; k < 4; k++) step();
    expect(td(rep) ?? null).toBeNull(); // no earthworks: nothing on the wire

    const d1 = terrace(1, 137, ['3,4', '3,5']);
    r.game.state.terrainDelta = d1; // what the WE10c commit will write (ITEMS bill + WORLD bake)
    for (let k = 0; k < 4; k++) step();
    expect(td(rep)!).toEqual(d1);
    expect(Array.from(decodeTile(td(rep)!.tiles['3,4'])!)).toEqual(Array.from(decodeTile(d1.tiles['3,4'])!));

    const d2 = terrace(2, -55, ['3,4', '3,5', '9,9']);
    r.game.state.terrainDelta = d2;
    for (let k = 0; k < 4; k++) step();
    expect(td(rep)!).toEqual(d2);

    r.join('kid', { profile: 'child', char: 'jacqueline' });
    const late = r.addViewer('kid').state as { terrainDelta?: TerrainDelta };
    expect(late.terrainDelta).toEqual(d2);
  });

  it('the room snapshot keeps the earthworks across a restart (save → new room)', () => {
    const r = new RoomSim({ seed: 11, worldV: 2 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    const d = terrace(3, 210, ['1,1']);
    r.game.state.terrainDelta = d;
    r.advance(0.25);
    const back = new RoomSim({ seed: 11, save: r.save() });
    expect(back.loadFailed).toBe(false);
    expect(back.game.state.terrainDelta).toEqual(d);
  });
});
