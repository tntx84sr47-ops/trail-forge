/**
 * MAP-LAIRS (COMBAT) — the open-world boss lairs as marks on the v2 world map (adult and child; the
 * v1 kid map frames only camp, lake and villages, so no lair falls inside it).
 *
 * Before: the map showed the 8 dungeon doors but none of the bosses that live in the open (Breakwood, the Murk
 * Guardian, the Squall, the White Elk, the Lost Lights Turtle), so a family only met them by chance and could not
 * find one again for a rematch.
 *
 * Read-only model (no state is written, no save change):
 * - which lairs: arenas of the spawn provider (v2 positions in v2 worlds) that are on the surface and are not
 *   story-driven (Il is the chapter-2 story fight; dungeon bosses wait behind their door mark);
 * - known (fog of war like the places): the family reached that region (`region:<id>` in `discovered`), has finished
 *   that boss at least once, or someone stands within KNOWN_NEAR m of it right now;
 * - state: 'awake' (the boss is up and not finished), 'resting' (finished, rematch wait running, `restSec` left),
 *   'calmed' (finished at least once, ready again) or 'wild' (never finished).
 */
import type { GameState } from '../types.ts';
import { BOSS_DEFS, bossesOf } from './bosses.ts';
import { ARENA_TRIGGER_MARGIN, REMATCH_SEC, arenaRecords } from './arenas.ts';
import { spawnProvider } from './spawn-provider.ts';
import { playersOf } from './mobs.ts';

/** Someone standing this close (m) to a lair shows it even before its region counts as reached. */
export const KNOWN_NEAR = 150;

export type LairState = 'wild' | 'calmed' | 'resting' | 'awake';

export interface LairMark {
  id: string;
  x: number;
  z: number;
  /** Arena radius (m); the boss wakes when someone comes within radius + ARENA_TRIGGER_MARGIN. */
  radius: number;
  region: string;
  state: LairState;
  /** Finishes so far (calmed in Family / Classic, beaten in Hardcore). */
  wins: number;
  /** Seconds of rematch wait left ('resting' only, else 0). */
  restSec: number;
}

/** Every open-world lair of this world, known or not (tests / QA). */
export function allLairs(state: GameState): { id: string; x: number; z: number; radius: number; region: string }[] {
  const out: { id: string; x: number; z: number; radius: number; region: string }[] = [];
  for (const a of spawnProvider().arenas(state)) {
    const space = (a as { space?: string }).space;
    if (space && space !== 'surface') continue;
    const def = BOSS_DEFS[a.id];
    if (!def || def.driver === 'story' || a.driver === 'story') continue;
    out.push({ id: a.id, x: a.x, z: a.z, radius: a.radius, region: a.region });
  }
  return out;
}

/** The lairs the family knows, with their state now. */
export function lairMarks(state: GameState): LairMark[] {
  const recs = (state.combat as { arenas?: ReturnType<typeof arenaRecords> } | undefined)?.arenas ?? {};
  const clock = (state.combat as { clock?: number } | undefined)?.clock ?? 0;
  const found = new Set(state.discovered ?? []);
  const live = state.combat ? bossesOf(state) : [];
  const people = playersOf(state).map((p) => p.pos);
  const out: LairMark[] = [];
  for (const a of allLairs(state)) {
    const r = recs[a.id];
    const wins = r?.wins ?? 0;
    const near = people.some((p) => Math.hypot(p.x - a.x, p.z - a.z) <= KNOWN_NEAR);
    if (!wins && !near && !found.has(`region:${a.region}`)) continue;
    const up = live.find((b) => b.id === a.id && b.mode !== 'calmed' && b.mode !== 'defeated');
    const rest = r?.doneAt !== undefined ? Math.max(0, REMATCH_SEC - (clock - r.doneAt)) : 0;
    const st: LairState = up ? 'awake' : rest > 0 && wins ? 'resting' : wins ? 'calmed' : 'wild';
    out.push({ ...a, state: st, wins, restSec: st === 'resting' ? Math.ceil(rest) : 0 });
  }
  return out;
}

/** MAP-LAIRS-2: metres outside the wake ring where a map walk to a lair stops. */
export const APPROACH_GAP = 6;

/**
 * MAP-LAIRS-2: where a child's map tap on a lair walks them — on their own side of the lair, APPROACH_GAP m outside
 * the ring that wakes the boss, so the walk never starts the fight by itself (they step in when they choose).
 * Already inside that spot's distance: stay where they are (null).
 */
export function lairApproach(l: { x: number; z: number; radius: number }, from: { x: number; z: number }): { x: number; z: number } | null {
  const stop = l.radius + ARENA_TRIGGER_MARGIN + APPROACH_GAP;
  const dx = from.x - l.x;
  const dz = from.z - l.z;
  const d = Math.hypot(dx, dz);
  if (d <= stop) return null;
  return { x: l.x + (dx / d) * stop, z: l.z + (dz / d) * stop };
}
