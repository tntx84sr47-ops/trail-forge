/**
 * WORLD W95 MINIMAP-TRAIL (S-0606372) — three-free hand-off between the W87 print layer (render/world2/snow-tracks.ts writes)
 * and the round HUD minimap (ui/minimap-horse.ts draws): the family's fresh prints (hero, members, horses, cart; not wild
 * animals) as world points with their visibility, so the toddler sees on the minimap where they walked. Pure projection.
 */

export interface TrailDot { x: number; z: number; /** 0..1, follows the print's fade */ a: number }

/** The live list (rewritten by the print layer a few times a second). */
export const trail: { dots: TrailDot[] } = { dots: [] };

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
