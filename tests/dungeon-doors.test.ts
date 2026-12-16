import { describe, expect, it } from 'vitest';
import { DOOR_KINDS, DOOR_NAMES, LANE, doorArt, doorCardLines, doorState, laneSide } from '../shared/combat/door-art-model.ts';
import { DOOR_AT, DUNGEONS } from '../shared/combat/dungeons.ts';
import { toWorld, type DungeonSpace } from '../shared/combat/space-provider.ts';

const sp = (id: string, fx = 0.6, fz = 0.8): DungeonSpace => ({ id, entrance: id, chapter: null, region: 'r', mapId: 'm', boss: null, holds: [], x: 100, z: -40, fx, fz });

describe('DUNGEON-DOORS dressing', () => {
  it('every dungeon has its own dressing, and a name in RU / EN', () => {
    for (const d of DUNGEONS) {
      expect(DOOR_KINDS).toContain(d.id);
      expect(DOOR_NAMES[d.id]?.ru).toBeTruthy();
      expect(DOOR_NAMES[d.id]?.en).toBeTruthy();
      expect(doorArt(sp(d.id)).props.length).toBeGreaterThanOrEqual(6);
    }
    const kinds = new Set(DUNGEONS.map((d) => doorArt(sp(d.id)).props.map((p) => p.k).sort().join()));
    expect(kinds.size).toBe(DUNGEONS.length);
  });

  it('stands at the real door (toWorld DOOR_AT), all of it outside the door', () => {
    for (const d of DUNGEONS) {
      const s = sp(d.id);
      const a = doorArt(s);
      const w = toWorld(s, DOOR_AT);
      expect(a.x).toBeCloseTo(w.x);
      expect(a.z).toBeCloseTo(w.z);
      for (const p of a.props) {
        const out = (p.x - a.x) * a.ox + (p.z - a.z) * a.oz;
        expect(out).toBeGreaterThan(0.2);
        expect(out).toBeLessThan(7);
      }
    }
  });

  it('keeps the lane through the door clear of anything standing', () => {
    const flat = new Set(['plate', 'stain', 'pool', 'beam']);
    for (const d of DUNGEONS) {
      const a = doorArt(sp(d.id, -0.8, 0.6));
      for (const p of a.props) if (!flat.has(p.k)) expect(Math.abs(laneSide(a, p.x, p.z))).toBeGreaterThanOrEqual(LANE);
    }
  });

  it('is the same every time (every family member sees the same door)', () => {
    expect(doorArt(sp('soot_fort'))).toEqual(doorArt(sp('soot_fort')));
  });
});

describe('DUNGEON-DOORS map card', () => {
  it('door state from the record', () => {
    expect(doorState(undefined)).toBe('new');
    expect(doorState({ room: 0, cp: 0, wins: 0 })).toBe('new');
    expect(doorState({ room: 2, cp: 2, wins: 0 })).toBe('started');
    expect(doorState({ room: 1, cp: 1, run: true, wins: 1 })).toBe('running');
    expect(doorState({ room: 0, cp: 0, wins: 2 })).toBe('cleared');
  });

  it('card lines RU / EN, calm in gentle worlds', () => {
    expect(doorCardLines('root_caves', undefined, 4, false)).toEqual(['🌿 Root Caves', 'Not explored yet · 4 rooms']);
    expect(doorCardLines('root_caves', { cp: 2, wins: 0 }, 4, true)[1]).toBe('Сохранено: комната 3 из 4');
    const won = doorCardLines('old_mines', { cp: 0, wins: 2 }, 5, false);
    expect(won[1]).toBe('Its keeper calmed ×2 ✓');
    expect(won[2]).toBe('5 rooms — open again');
    expect(doorCardLines('old_mines', { wins: 1 }, 5, false, true)[1]).toContain('beaten');
    expect(doorCardLines('moon_glade', { room: 1, run: true }, 4, false)[1]).toBe('A run is on: room 2 of 4');
  });
});
