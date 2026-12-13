/**
 * GFX-CONTACT-AO (LIVEOPS) — pure rules of the ground contact-occlusion decals, no `three` import (root tests read it).
 * On the iPhone path there is no SSAO (no composer on mobileUa) and the sun shadow camera covers only ±28 m, so trees,
 * rocks and resource nodes beyond it sit on the ground with no contact darkening. One instanced draw of soft
 * multiply decals under the nearest grounded objects fixes that.
 */

export type AoKind = 'tree' | 'rock' | 'node-tree' | 'node-stone';

/** Which instanced meshes feed the decals (by name), and how strong / how wide their contact shade is. */
export const AO_SOURCES: readonly { match: RegExp; kind: AoKind }[] = [
  { match: /^tree-colliders$/, kind: 'tree' }, // one instance per standing tree, near and far (impostors included)
  { match: /^glb-rocks$/, kind: 'rock' },
  { match: /^resource-nodes:tree$/, kind: 'node-tree' },
  { match: /^resource-nodes:stone$/, kind: 'node-stone' },
];

export const AO_STRENGTH: Record<AoKind, number> = { tree: 0.6, rock: 0.68, 'node-tree': 0.58, 'node-stone': 0.68 };

export const AO_MAX = { low: 160, medium: 256, high: 384, ultra: 384 } as const;
/** Sun-shadow decals (trees only) on top of the contact shade; together ≤ AO_CAP instances in the one draw. */
export const SUN_MAX = 192;
export const AO_CAP = 384 + SUN_MAX;
/** Decals fade out between FADE_NEAR and FADE_FAR metres from the camera (fog takes over there). */
export const AO_FADE_NEAR = 55;
export const AO_FADE_FAR = 85;
/** Re-pick the nearest decals at most this often, or sooner when the camera moved this far. */
export const AO_REFRESH_MS = 1000;
export const AO_REFRESH_MOVE = 6;

/**
 * Decal radius (m). Trees: the collider is a thin trunk box, so the radius follows the tree's scale (a canopy shades
 * ~2 m around the trunk). Rocks / nodes: a bit wider than their footprint, so the shade spills out from under them.
 */
export function aoRadius(kind: AoKind, scale: number, footprint: number): number {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  if (kind === 'tree') return clamp(2.1 * s, 1.2, 4);
  const f = Number.isFinite(footprint) && footprint > 0 ? footprint : 1;
  return clamp(0.62 * f * s, 0.45, 3.2);
}

export type AoSpot = { x: number; z: number; r: number; k: number; d2: number };

/**
 * The `max` spots nearest to (cx, cz) within `maxDist`, nearest first. Spots closer than 0.6 m to an already kept one
 * are merged (stacked trees / duplicated sources would multiply twice into a black hole).
 */
export function pickNearest(spots: AoSpot[], cx: number, cz: number, max: number, maxDist: number): AoSpot[] {
  const lim = maxDist * maxDist;
  const near: AoSpot[] = [];
  for (const s of spots) {
    s.d2 = (s.x - cx) ** 2 + (s.z - cz) ** 2;
    if (s.d2 <= lim) near.push(s);
  }
  near.sort((a, b) => a.d2 - b.d2);
  const out: AoSpot[] = [];
  for (const s of near) {
    if (out.length >= max) break;
    let dup = false;
    for (let i = out.length - 1, n = 0; i >= 0 && n < 24; i--, n++) {
      const o = out[i]!;
      if ((o.x - s.x) ** 2 + (o.z - s.z) ** 2 < 0.36) {
        dup = true;
        break;
      }
    }
    if (!dup) out.push(s);
  }
  return out;
}

/** Shade at normalised distance t (0 centre … 1 rim): soft, no visible edge, darkest under the object. Mirrors AO_FRAG. */
export function aoFalloff(t: number): number {
  const u = 1 - smooth(0, 1, Math.min(1, Math.max(0, t)));
  return u * u;
}

/**
 * Far sun shadow. The shadow map covers only ±28 m (sky.ts shadow camera), so beyond that trees lose their sun shadow
 * at a hard line. A soft decal stands in: offset away from the sun by crown height / tan(elevation) (capped), stretched
 * along that direction, fading in from SUN_FADE_FROM m (where shadow maps are on) and with the light's strength.
 */
export const SUN_FADE_FROM = 20;
export const SUN_FADE_LEN = 9;
export function sunShadowSpot(
  x: number,
  z: number,
  r: number,
  crownH: number,
  sunDir: { x: number; y: number; z: number },
): { x: number; z: number; along: number; across: number; yaw: number } | null {
  const horiz = Math.hypot(sunDir.x, sunDir.z);
  if (sunDir.y <= 0.05 || horiz < 1e-4) return null; // sun below / at the horizon, or straight overhead
  const off = Math.min(6, (crownH * horiz) / sunDir.y);
  const dx = -sunDir.x / horiz,
    dz = -sunDir.z / horiz;
  return { x: x + dx * off * 0.8, z: z + dz * off * 0.8, along: r * (1 + 0.45 * Math.min(2, off / r)), across: r * 0.95, yaw: Math.atan2(dx, dz) };
}
/** Strength of the far sun shadow from the light: none at night / dusk, full in a clear day. */
export function sunShadowK(sunDirY: number, intensity: number): number {
  const elev = smooth(0.05, 0.3, sunDirY);
  return 0.5 * elev * clamp((intensity - 0.5) / 1.5, 0, 1);
}

/** `?contactao=0` switches the decals off (A/B, safety). */
export function contactAoOff(search: string): boolean {
  return /[?&]contactao=0(&|$)/.test(search);
}

function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}
function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
