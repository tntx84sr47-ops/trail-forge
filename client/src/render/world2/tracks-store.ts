/**
 * WORLD W95 MINIMAP-TRAIL (S-0606372) — three-free hand-off between the W87 print layer (render/world2/snow-tracks.ts writes)
 * and the round HUD minimap (ui/minimap-horse.ts draws): the family's fresh prints (hero, members, horses, cart; not wild
 * animals) as world points with their visibility, so the toddler sees on the minimap where they walked. Pure projection.
 */
import { COMBAT_TRACK_NAMES } from '../../combat/combat-tracks.ts'; // ==== COMBAT ==== COMBAT-TRACKS

export interface TrailDot { x: number; z: number; /** 0..1, follows the print's fade */ a: number }

/** W96: a fresh wild-animal print (species, heading it went along, seconds old). */
export interface AnimalPrint { x: number; z: number; sp: string; yaw: number; age: number }

/** The live lists (rewritten by the print layer a few times a second). */
export const trail: { dots: TrailDot[]; animals: AnimalPrint[] } = { dots: [], animals: [] };

export const TRAIL = {
  /** dot radius on the minimap (px) and its colour (cream, like the minimap's horse disc) */
  dotPx: 1.9,
  rgb: '255,240,205',
  /** a fresh print's opacity on the minimap (faint: the trail stays under every mark) */
  alpha: 0.85,
  /** dots fainter than this are skipped */
  minA: 0.08,
  /** the trail stays this far inside the rim (share of the range, like the straw targets) */
  rim: 0.92,
} as const;

/**
 * Minimap pixels of the dots for a heading-up minimap `w` px wide showing `range` m to the rim around (px, pz) facing `yaw`
 * (same basis as hud.ts drawMinimap). Dots past the rim or too faint are dropped; consecutive dots closer than 1 px merge.
 */
export function minimapDots(dots: readonly TrailDot[], px: number, pz: number, yaw: number, range: number, w: number): { x: number; y: number; a: number }[] {
  const scale = (w * 0.46) / range;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const out: { x: number; y: number; a: number }[] = [];
  let lx = NaN, ly = NaN;
  for (const d of dots) {
    if (d.a < TRAIL.minA) continue;
    const dx = d.x - px, dz = d.z - pz;
    if (dx * dx + dz * dz > (range * TRAIL.rim) ** 2) continue;
    const rx = -dx * c + dz * s;
    const rz = dx * s + dz * c;
    const x = w / 2 + rx * scale, y = w / 2 - rz * scale;
    if (Math.abs(x - lx) < 1 && Math.abs(y - ly) < 1) continue;
    out.push({ x, y, a: d.a });
    lx = x;
    ly = y;
  }
  return out;
}

/** W96 TRACKS-CHIP: how close the hero must stand to a fresh animal print to read it. */
export const WHOSE = { reachM: 2.5, /** W99: tracks younger than this read «fresh» (the animal is close) */ freshS: 15 } as const;

/** W99: are these tracks fresh (the animal passed moments ago)? */
export const freshTracks = (age: number): boolean => age < WHOSE.freshS;

/** The freshest animal print within WHOSE.reachM of (x, z), or null. */
export function whoseTracks(prints: readonly AnimalPrint[], x: number, z: number): AnimalPrint | null {
  let best: AnimalPrint | null = null;
  for (const a of prints) {
    if ((a.x - x) ** 2 + (a.z - z) ** 2 > WHOSE.reachM ** 2) continue;
    if (!best || a.age < best.age) best = a;
  }
  return best;
}

/**
 * Clockwise screen rotation (radians, 0 = up) of an arrow showing world heading `yaw` (atan2(dx, dz)) on a heading-up view
 * of a hero facing `heroYaw` — the minimap's basis (forward = (sin, cos), screen-right = (−cos, sin)).
 */
export const arrowTurn = (yaw: number, heroYaw: number): number => Math.atan2(-Math.sin(yaw - heroYaw), Math.cos(yaw - heroYaw));

/** Emoji and the RU (genitive: «Следы оленя») / EN names of every animal that leaves W93 tracks. */
export const TRACK_NAMES: Record<string, { e: string; ru: string; en: string }> = {
  deer: { e: '🦌', ru: 'оленя', en: 'Deer' },
  elk: { e: '🫎', ru: 'лося', en: 'Elk' },
  boar: { e: '🐗', ru: 'кабана', en: 'Boar' },
  wolf: { e: '🐺', ru: 'волка', en: 'Wolf' },
  fox: { e: '🦊', ru: 'лисы', en: 'Fox' },
  rabbit: { e: '🐇', ru: 'зайца', en: 'Rabbit' },
  bobcat: { e: '🐈', ru: 'рыси', en: 'Bobcat' },
  raccoon: { e: '🦝', ru: 'енота', en: 'Raccoon' },
  opossum: { e: '🐾', ru: 'опоссума', en: 'Opossum' },
  otter: { e: '🦦', ru: 'выдры', en: 'Otter' },
  armadillo: { e: '🐾', ru: 'броненосца', en: 'Armadillo' },
};
Object.assign(TRACK_NAMES, COMBAT_TRACK_NAMES); // ==== COMBAT ==== COMBAT-TRACKS: gator, Crew, the walking bosses
