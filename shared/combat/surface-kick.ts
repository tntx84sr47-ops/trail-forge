/**
 * SURFACE-KICK — what a footfall, a ground blow or a running creature throws up depends on the ground it meets:
 * a river splashes (spray + a ring on the water), snow puffs white powder, mud and rain-soaked earth throw dark clods
 * (wet ground raises no dust), dry sand and earth smoke with dust and grit, stone gives grit, planks a few splinters.
 * Pure (no three.js): `kickGround` names the ground, `kickPlan` the particle bursts. The client feeds them into the
 * shared particle pool. Every mode: dust and spray are not violence.
 */

export type KickGround = 'water' | 'snow' | 'mud' | 'sand' | 'grass' | 'stone' | 'wood';
/** step = a boss's heavy footfall; strike = a blow that meets the ground; shake = a phase-shake ring puff; run = a running mob's footfall. */
export type KickAct = 'step' | 'strike' | 'shake' | 'run';
/** Particle kinds of the shared pool this module uses ('snow' and 'clod' are SURFACE-KICK's own, appended to the pool). */
export type KickKind = 'dust' | 'stone' | 'leaf' | 'water' | 'ring' | 'wood' | 'snow' | 'clod' | 'breath' | 'spark' | 'smoke'; // breath: BEAST-BREATH; spark / smoke: NEST-ART (plain bursts only)
export interface KickPart {
  kind: KickKind;
  n: number;
  scale: number;
  /** emit on the water surface (not the river bed) */
  atWater?: boolean;
}

/** Snow cover at or above this counts as snow (the same threshold as the boss ground marks). */
export const SNOW_COVER = 0.35;
/** Running mobs: the footfall speed (m/s) from which they kick, how far from the camera, and a per-second budget. */
export const RUN_KICK = { minSpeed: 2.2, range: 40, perS: 14 } as const;

export const isWet = (weather: string | undefined): boolean => weather === 'rain' || weather === 'storm';

/**
 * The ground under a foot. `surface` is the audio surface (clientSurface: water / wood / stone / mud / sand / grass /
 * field), `snow` the snow cover there (0..1). Water and building floors win over snow; Tinnik's marsh is always mud.
 */
export function kickGround(surface: string, snow: number, weather: string | undefined, who = ''): KickGround {
  if (surface === 'water') return 'water';
  if (surface === 'wood') return 'wood';
  if (snow >= SNOW_COVER) return 'snow';
  if (surface === 'stone') return 'stone';
  if (surface === 'mud' || who === 'boss_tinnik') return 'mud';
  if (surface === 'sand') return isWet(weather) ? 'mud' : 'sand';
  return 'grass';
}

const up = (n: number): number => Math.max(1, Math.ceil(n));

/**
 * The bursts for one kick. `n` is the base particle count the motion asked for (dust count today), `scale` the puff size
 * for that body. Totals stay within ~1.5× of today's dust+grit, so the particle budget does not move.
 */
export function kickPlan(ground: KickGround, act: KickAct, n: number, scale: number, weather?: string): KickPart[] {
  if (!(n > 0)) return [];
  const wet = isWet(weather);
  const heavy = act === 'strike';
  switch (ground) {
    case 'water':
      return [
        { kind: 'water', n: up(n * (heavy ? 1.6 : 1.2)), scale: scale * 0.9, atWater: true },
        { kind: 'ring', n: act === 'run' ? 1 : heavy ? 2 : 1, scale: Math.max(0.6, scale * 0.8), atWater: true },
      ];
    case 'snow':
      return [{ kind: 'snow', n: up(n * (heavy ? 1.5 : 1.2)), scale: scale * 1.1 }];
    case 'mud':
      return [
        { kind: 'clod', n: up(n * 0.7), scale: Math.min(1.4, scale * 0.7) },
        ...(wet && act !== 'run' ? [{ kind: 'water' as const, n: up(n / 4), scale: scale * 0.6 }] : []),
      ];
    case 'sand':
      return [
        { kind: 'dust', n: up(n), scale },
        { kind: 'stone', n: up(n / 3), scale: 1.2 }, // grey grit: readable on sand, where sandy dust vanishes
      ];
    case 'stone':
      return [
        { kind: 'stone', n: up(n / 2), scale: 1.2 },
        ...(wet ? [] : [{ kind: 'dust' as const, n: up(n / 3), scale: scale * 0.8 }]),
      ];
    case 'wood':
      return [
        { kind: 'wood', n: up(n / 3), scale: 0.8 },
        ...(wet ? [] : [{ kind: 'dust' as const, n: up(n / 4), scale: scale * 0.7 }]),
      ];
    case 'grass':
    default:
      return wet
        ? [
            { kind: 'clod', n: up(n / 3), scale: Math.min(1.2, scale * 0.6) },
            { kind: 'leaf', n: up(n / 3), scale: 1 },
          ]
        : [
            { kind: 'dust', n: up(n * 0.6), scale },
            { kind: 'leaf', n: up(n / 3), scale: 1 },
          ];
  }
}

/** A running mob's base count and puff size by its build: big beasts throw more. */
export const RUN_KICK_OF: Record<string, { n: number; scale: number }> = {
  touched_boar: { n: 4, scale: 0.9 },
  murk_guardian: { n: 5, scale: 1.1 },
  touched_wolf: { n: 3, scale: 0.7 },
  touched_gator: { n: 3, scale: 0.8 },
  shadow_leaper: { n: 3, scale: 0.7 },
  murk_mole: { n: 3, scale: 0.7 },
  touched_raccoon: { n: 2, scale: 0.5 },
  ore_beetle: { n: 2, scale: 0.5 },
  harvestman_spider: { n: 2, scale: 0.5 },
}
export const runKickOf = (mobId: string): { n: number; scale: number } => RUN_KICK_OF[mobId] ?? { n: 2, scale: 0.6 };

/** A small token budget: `take()` is true while kicks are left this second. */
export class KickBudget {
  private readonly perS: number;
  private left: number;
  private t = 0;
  constructor(perS: number = RUN_KICK.perS) {
    this.perS = perS;
    this.left = perS;
  }
  tick(dt: number): void {
    this.t += dt;
    if (this.t >= 1) {
      this.t %= 1;
      this.left = this.perS;
    }
  }
  take(): boolean {
    if (this.left <= 0) return false;
    this.left--;
    return true;
  }
}
