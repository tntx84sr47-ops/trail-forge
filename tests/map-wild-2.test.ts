import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { spawnProvider } from '../shared/combat/spawn-provider.ts';
import { LEASH } from '../shared/combat/ecology.ts';
import { liveLine, roamR, wildCardLines, wildNow, zoneAt } from '../shared/combat/wild-zones.ts';

const known = () => {
  const g = createGame({ seed: 7, worldV: 2 } as never);
  const st = g.state;
  st.timeOfDay = 0.42;
  st.discovered = [...(st.discovered ?? []), ...spawnProvider().zones(st).map((z) => `region:${z.region}`)];
  return st;
};

describe('MAP-WILD-2', () => {
  it('zoneAt: inside the roaming ground (spawn circle + leash), not beyond', () => {
    const st = known();
    const f = spawnProvider().zones(st).find((z) => z.id === 'forest_fauna')!;
    expect(roamR(f)).toBe(f.radius + LEASH);
    expect(zoneAt(st, f.x + f.radius + LEASH - 2, f.z)?.id).toBe('forest_fauna');
    expect(zoneAt(st, f.x + f.radius + LEASH + 400, f.z + 400)?.id ?? null).not.toBe('forest_fauna');
  });
  it('zoneAt is empty for a zone the family does not know', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const st = g.state;
    st.discovered = (st.discovered ?? []).filter((d: string) => !d.startsWith('region:'));
    st.player.position.x = 1e5;
    const f = spawnProvider().zones(st).find((z) => z.id === 'forest_fauna')!;
    expect(zoneAt(st, f.x + 1e4, f.z)).toBeNull();
  });
  it('wildNow counts live creatures the zone sent out, by name, calmed ones not', () => {
    const st = known();
    const mk = (uid: string, id: string, zone: string, mode = 'idle') => ({ uid, id, zone, mode, x: 0, z: 0, y: 0, yaw: 0, t: 0, bar: 1, barMax: 1 });
    (st as unknown as { combat: unknown }).combat = { ...(st.combat ?? {}), mobs: [mk('a', 'touched_wolf', 'forest_fauna'), mk('b', 'touched_wolf', 'forest_fauna'), mk('c', 'touched_raven', 'forest_fauna'), mk('d', 'touched_wolf', 'forest_fauna', 'calmed'), mk('e', 'touched_wolf', 'ridge_fauna')] };
    expect(wildNow(st, 'forest_fauna', false)).toEqual([{ name: 'wolves', n: 2 }, { name: 'ravens', n: 1 }]);
    expect(wildNow(st, 'forest_fauna', true)[0]).toEqual({ name: 'волки', n: 2 });
    expect(wildNow(st, 'lake_fauna', false)).toEqual([]);
  });
  it('liveLine: who is out now, else the last scuffle, else quiet (RU / EN)', () => {
    expect(liveLine([{ name: 'wolves', n: 2 }], false, 'x')).toBe('Out there now: wolves ×2');
    expect(liveLine([{ name: 'волки', n: 2 }], true, null)).toBe('Сейчас здесь: волки ×2');
    expect(liveLine([], false, 'Signs of a scuffle · 3 min ago')).toBe('Signs of a scuffle · 3 min ago');
    expect(liveLine([], true, null)).toBe('Сейчас тихо');
    expect(liveLine([], false, null)).toBe('Quiet now');
  });
  it('the card ends with the live line', () => {
    const z = { id: 'forest_fauna', x: 0, z: 0, radius: 80, region: 'forest', glyphs: [], night: false };
    const l = wildCardLines(z, false, 'Out there now: wolves ×2');
    expect(l.at(-1)).toBe('Out there now: wolves ×2');
    expect(wildCardLines(z, false).at(-1)).toBe('Day now');
  });
});
