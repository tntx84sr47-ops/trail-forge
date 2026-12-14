/**
 * COMBAT-TRACKS (claude5): combat creatures leave tracks on the same grounds as wild animals (WORLD W87–W96: snow above the
 * live snowline, beaches and river banks, rain mud), with the same fade and weathering. Pure table + picker (no three):
 * WORLD's snow-tracks.ts calls combatTrackers() in its W93 animal loop (one marked COMBAT line) and lays the prints itself.
 *
 * - Touched wolf / boar / raccoon use the wild species' gait and name (the «whose tracks?» chip says «wolf tracks»).
 * - Gators sprawl (a wide straddle), Crew men leave boot prints, a shadow leaper long bounds.
 * - Walking bosses: White Elk and the dark deer = big cloven slots, Breakwood = broad wooden hooves, golem / Murk Guardian /
 *   Tinnik = heavy round pads a stride apart, Captain Soot = boots, the hermit crab = small scuttle dots on a wide base,
 *   the Lost Lights Turtle = flipper prints far apart (on her beach).
 * - None: flyers (ravens, bats, Squall), swimmers (pike, eel, Python King), drifters (wisps, swarm, slugs, Soot and the
 *   Murk), cave dwellers, story / puzzle bosses that stay put (Il, Mirror Keeper, Thorn Queen).
 * A mob below the ground (a cave or dungeon room) leaves nothing on the surface above it.
 */
import type { GameState } from '@shared/types.ts';
import type { Gait } from '../render/world2/snow-tracks-model.ts';

/** Print size [width, length] m, stride m, half the straddle m — the snow-tracks Gait. All lie as 'paw' / 'slot' ovals. */
const g = (kind: 'slot' | 'paw', w: number, l: number, stride: number, side: number): Gait => ({ kind, size: [w, l], stride, side });

const BOOT = g('paw', 0.11, 0.28, 0.75, 0.1);
const HEAVY = g('paw', 0.7, 0.8, 1.6, 0.53); // golem build: feet ±0.53 m, 0.8 m wide (boss-recipes)

/** Mob id → gait and the chip's species key. Same gait numbers as GAIT for the touched wild animals. */
export const MOB_TRACKS: Record<string, { gait: Gait; sp: string }> = {
  touched_wolf: { gait: g('paw', 0.09, 0.11, 0.75, 0.05), sp: 'wolf' },
  touched_boar: { gait: g('slot', 0.06, 0.07, 0.4, 0.09), sp: 'boar' },
  touched_raccoon: { gait: g('paw', 0.07, 0.08, 0.3, 0.06), sp: 'raccoon' },
  touched_gator: { gait: g('paw', 0.14, 0.16, 0.5, 0.22), sp: 'gator' },
  shadow_leaper: { gait: g('paw', 0.1, 0.12, 1.6, 0.06), sp: 'leaper' },
  artel_scout: { gait: BOOT, sp: 'crew' },
  artel_thug: { gait: g('paw', 0.12, 0.3, 0.7, 0.12), sp: 'crew' },
  artel_archer: { gait: BOOT, sp: 'crew' },
  artel_arsonist: { gait: BOOT, sp: 'crew' },
  artel_drover: { gait: BOOT, sp: 'crew' },
};

/** Boss id → gait and the chip's key (bosses are big: the prints are too). */
export const BOSS_TRACKS: Record<string, { gait: Gait; sp: string }> = {
  boss_white_elk: { gait: g('slot', 0.17, 0.21, 1.4, 0.3), sp: 'white_elk' },
  boss_dark_deer: { gait: g('slot', 0.17, 0.22, 1.5, 0.3), sp: 'dark_deer' },
  boss_breakwood: { gait: g('slot', 0.3, 0.36, 1.6, 0.55), sp: 'breakwood' },
  boss_artel_golem: { gait: HEAVY, sp: 'golem' },
  boss_murk_guardian: { gait: HEAVY, sp: 'murk_guardian' },
  boss_tinnik: { gait: g('paw', 0.75, 0.85, 1.5, 0.53), sp: 'tinnik' },
  boss_captain_soot: { gait: g('paw', 0.13, 0.32, 0.9, 0.12), sp: 'captain_soot' },
  boss_hermit_crab: { gait: g('paw', 0.12, 0.12, 0.35, 0.7), sp: 'hermit_crab' },
  boss_lost_lights_turtle: { gait: g('paw', 0.45, 0.3, 1.3, 1.0), sp: 'turtle' },
};

/** Chip names (emoji, RU genitive for «Следы …», EN) for the keys the wild table (TRACK_NAMES) does not have. */
export const COMBAT_TRACK_NAMES: Record<string, { e: string; ru: string; en: string }> = {
  gator: { e: '🐊', ru: 'аллигатора', en: 'Gator' },
  leaper: { e: '🐾', ru: 'теневого прыгуна', en: 'Shadow leaper' },
  crew: { e: '👢', ru: 'людей Артели', en: 'Crew' },
  white_elk: { e: '🦌', ru: 'Белого оленя', en: 'White Elk' },
  dark_deer: { e: '🦌', ru: 'Тёмного оленя', en: 'Dark deer' },
  breakwood: { e: '🪵', ru: 'духа Бурелома', en: 'Breakwood spirit' },
  golem: { e: '🪨', ru: 'голема Артели', en: 'Crew golem' },
  murk_guardian: { e: '🌑', ru: 'Стража Хмари', en: 'Murk Guardian' },
  tinnik: { e: '🟤', ru: 'Тинника', en: 'Tinnik' },
  captain_soot: { e: '👢', ru: 'Капитана Сажи', en: 'Captain Soot' },
  hermit_crab: { e: '🦀', ru: 'краба-отшельника', en: 'Hermit crab' },
  turtle: { e: '🐢', ru: 'Черепахи', en: 'Turtle' },
};

/** At most this many combat creatures (nearest first), this close to the camera, leave prints (shared ring buffer). */
export const COMBAT_TRACKS = { max: 4, nearM: 45, underM: 3 } as const;

export interface CombatTracker { key: string; x: number; z: number; gait: Gait; sp: string; d2: number }

/**
 * The combat creatures near (cx, cz) that leave prints now, nearest first. Keys start with 'a:c:' so WORLD's W93 walker
 * cleanup (keys 'a:…' not kept this frame) also drops theirs. `groundAt` skips anyone well below the ground (caves).
 */
export function combatTrackers(state: GameState, cx: number, cz: number, groundAt?: (x: number, z: number) => number): CombatTracker[] {
  const c = state.combat;
  if (!c) return [];
  const out: CombatTracker[] = [];
  const r2 = COMBAT_TRACKS.nearM ** 2;
  const add = (uid: string, x: number, y: number, z: number, t: { gait: Gait; sp: string } | undefined) => {
    if (!t) return;
    const d2 = (x - cx) ** 2 + (z - cz) ** 2;
    if (d2 >= r2) return;
    if (groundAt && y < groundAt(x, z) - COMBAT_TRACKS.underM) return;
    out.push({ key: 'a:c:' + uid, x, z, gait: t.gait, sp: t.sp, d2 });
  };
  for (const m of c.mobs ?? []) if (m.mode !== 'dissolve') add(m.uid, m.x, m.y, m.z, MOB_TRACKS[m.id]);
  for (const b of c.bosses ?? []) if (b.mode !== 'defeated') add(b.uid, b.x, b.y, b.z, BOSS_TRACKS[b.id]);
  out.sort((a, b) => a.d2 - b.d2);
  if (out.length > COMBAT_TRACKS.max) out.length = COMBAT_TRACKS.max;
  return out;
}
