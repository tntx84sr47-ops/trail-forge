import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { SPEAK_RANGE, speakerSpot } from '../shared/speaker-spot.ts';

describe('D-2 speaker spot', () => {
  it('hero, companion and story speakers resolve; an unknown NPC is the closest adult villager in range, else null', () => {
    const g = createGame({ seed: 5 } as never);
    const s = g.state;
    expect(speakerSpot(s, 'hero')).toMatchObject({ kind: 'hero', x: s.player.position.x });
    const j = s.companions.jacqueline;
    expect(speakerSpot(s, 'jacqueline')).toMatchObject({ kind: 'companion', x: j.x, z: j.z });
    j.present = false;
    expect(speakerSpot(s, 'jacqueline')).toBeNull(); // no companion in this world
    expect(speakerSpot(s, 'marta')).toMatchObject({ kind: 'story' });
    // far from every villager: nobody to speak
    s.player.position.x += 5000;
    expect(speakerSpot(s, 'saveliy')).toBeNull();
    // next to a villager: that one speaks (a child never does)
    const v = s.npcs.find((n) => n.role !== 'child' && n.role !== 'elder' && !n.hostile)!;
    s.player.position.x = v.x + 2;
    s.player.position.z = v.z;
    const r = speakerSpot(s, 'saveliy')!;
    expect(r.kind).toBe('villager');
    expect(Math.hypot(r.x - v.x, r.z - v.z)).toBeLessThan(SPEAK_RANGE);
    expect(r.npcId).toBeTruthy(); // D-2b: the client turns this villager to the hero and plays the talk gesture
  });
});
