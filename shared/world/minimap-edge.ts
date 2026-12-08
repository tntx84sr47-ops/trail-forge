/**
 * WORLD W54 (S-6ac8d5e): a heading-up minimap shows `range` metres; something beyond it (the family's tamed horse) is
 * pinned to the disc edge in its direction so a child sees which way to go. Pure: same basis as client/src/ui/hud.ts
 * drawMinimap (forward = (sin yaw, cos yaw), screen-right = (−cos yaw, sin yaw)).
 */
/** The minimap shows this many metres (client/src/ui/hud.ts drawMinimap `range`). */
export const MINIMAP_RANGE = 180;

/** W55 (S-b65212b): the tamed horse is "far" — beyond what the minimap shows (and the hero is not riding it). */
export function horseFar(st: { player: { mounted?: unknown; position: { x: number; z: number } }; horses: readonly { tamed?: boolean; mounted?: boolean; x: number; z: number }[] }, range = MINIMAP_RANGE): boolean {
  if (st.player.mounted) return false;
  const h = st.horses.find((x) => x.tamed && !x.mounted);
  return !!h && Math.hypot(h.x - st.player.position.x, h.z - st.player.position.z) > range;
}

export interface EdgeMark {
  /** Screen position on the minimap canvas, px. */
  x: number;
  y: number;
  /** Direction from the centre (screen), radians, 0 = right, for an arrow. */
  ang: number;
  /** World distance, m. */
  dist: number;
}

/** The edge mark for a target at (tx, tz) seen from (px, pz) heading `yaw`, or null when it is inside `range` (drawn normally). */
export function minimapEdgeMark(
  tx: number,
  tz: number,
  px: number,
  pz: number,
  yaw: number,
  range: number,
  cx: number,
  cy: number,
  edgeR: number,
): EdgeMark | null {
  const dx = tx - px;
  const dz = tz - pz;
  const dist = Math.hypot(dx, dz);
  if (!(dist > range)) return null;
  const rx = -dx * Math.cos(yaw) + dz * Math.sin(yaw);
  const rz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const ang = Math.atan2(-rz, rx); // screen y grows downward
  return { x: cx + Math.cos(ang) * edgeR, y: cy + Math.sin(ang) * edgeR, ang, dist };
}
