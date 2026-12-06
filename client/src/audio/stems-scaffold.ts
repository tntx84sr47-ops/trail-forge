/**
 * G174: recorded stems scaffold — biome themes map to 2–3 stem asset keys
 * under assets/g6/music/{theme}-{0|1|2}.mp3. Procedural MusicDirector pads
 * are the offline / fetch-fail fallback (never leave the world silent).
 */
import type { Mood } from './music.ts';
import { THEMES, type Theme } from '../g6/world-music.ts';

export type StemSlot = 0 | 1 | 2;

/** Canonical recorded stem keys per theme (always 3 planned; load may soft-fail). */
export function stemKeys(theme: Theme): readonly [`${Theme}-0`, `${Theme}-1`, `${Theme}-2`] {
  return [`${theme}-0`, `${theme}-1`, `${theme}-2`] as const;
}

/** Minimum stems that must decode before we treat the theme as "recorded live". */
export const STEM_MIN_OK = 2;

/** Procedural pad mood when recorded stems are missing / blocked / failed. */
export const STEM_PROCEDURAL: Record<Theme, Mood> = {
  moontrail: 'day',
  florida: 'warm',
  dungeon: 'tension',
  lakeside: 'water',
  forest: 'day',
  meadow: 'day',
  ridge: 'sunset',
  'florida-coast': 'water',
  home: 'warm',
};

export function proceduralMoodFor(theme: string): Mood {
  if ((THEMES as readonly string[]).includes(theme)) return STEM_PROCEDURAL[theme as Theme];
  return 'day';
}

export function isStemTheme(id: string): id is Theme {
  return (THEMES as readonly string[]).includes(id);
}

/** Manifest snapshot for labs / tests / drop-in recorded replacements. */
export function stemsManifest(): { theme: Theme; stems: readonly string[]; procedural: Mood }[] {
  return THEMES.map((theme) => ({
    theme,
    stems: stemKeys(theme),
    procedural: STEM_PROCEDURAL[theme],
  }));
}
