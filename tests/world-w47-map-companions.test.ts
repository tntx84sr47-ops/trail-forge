import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { mapCompanions } from '../shared/world/map-companions.ts';

/** W47 (S-3c89c35): Adam and AI-led Jacqueline on the world map, by the same rules as the HUD name tags. */
describe('W47 map companions', () => {
  it('Adam unless carried; Jacqueline only while AI-led, present and not played by this member', () => {
    const g = createGame({ seed: 7, worldV: 2 } as any);
    const st = g.state;
    const ids = () => mapCompanions(st).map((c) => c.id);
    expect(ids()).toContain('adam');
    const adam = mapCompanions(st).find((c) => c.id === 'adam')!;
    expect(adam.x).toBe(st.companion.x);
    expect(adam.z).toBe(st.companion.z);
    st.companion.carried = true;
    expect(ids()).not.toContain('adam');
    st.companion.carried = false;

    const j = st.companions.jacqueline;
    j.present = true;
    j.controller = 'ai';
    expect(ids()).toEqual(['adam', 'jacqueline']);
    j.present = false; // the companion switch hid her (LEAD J1)
    expect(ids()).not.toContain('jacqueline');
    j.present = true;
    j.controller = 'player'; // a person plays her: the map draws members already
    expect(ids()).not.toContain('jacqueline');
    j.controller = 'ai';
    j.claimedBy = 'server';
    expect(ids()).not.toContain('jacqueline');
  });

  it('a broken position never reaches the map', () => {
    expect(mapCompanions({ player: {}, companion: { x: NaN, z: 0, carried: false } })).toEqual([]);
    expect(mapCompanions({ player: {} })).toEqual([]);
  });
});
