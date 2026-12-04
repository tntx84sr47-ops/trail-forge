/**
 * Il (lake, ch2): driven by shared/story.ts (boat + net stations: one player rows, the other throws the net).
 * The combat layer never spawns him (`driver: story`); this file keeps the one-file-per-boss registry complete
 * and documents where his mechanic lives.
 */
import type { BossMechanic } from './boss-kit.ts';

export const il: BossMechanic = {
  summary: 'Story-driven: row the boat and throw the net together (shared/story.ts).',
};
