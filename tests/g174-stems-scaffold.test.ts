import { describe, it, expect } from 'vitest';
import { THEMES } from '../client/src/g6/world-music.ts';
import {
  STEM_MIN_OK,
  STEM_PROCEDURAL,
  isStemTheme,
  proceduralMoodFor,
  stemKeys,
  stemsManifest,
} from '../client/src/audio/stems-scaffold.ts';

describe('G174 recorded stems scaffold', () => {
  it('lists 3 stem keys for every G6 theme', () => {
    for (const theme of THEMES) {
      const keys = stemKeys(theme);
      expect(keys).toHaveLength(3);
      expect(keys[0]).toBe(`${theme}-0`);
      expect(keys[2]).toBe(`${theme}-2`);
      expect(STEM_PROCEDURAL[theme]).toBeTruthy();
    }
    expect(STEM_MIN_OK).toBe(2);
  });

  it('manifest covers all themes with procedural fallback moods', () => {
    const m = stemsManifest();
    expect(m.map((r) => r.theme)).toEqual([...THEMES]);
    expect(proceduralMoodFor('lakeside')).toBe('water');
    expect(proceduralMoodFor('dungeon')).toBe('tension');
    expect(proceduralMoodFor('nope')).toBe('day');
    expect(isStemTheme('forest')).toBe(true);
    expect(isStemTheme('space')).toBe(false);
  });
});
