/**
 * G198: ArcheAge-style haul compass — bearing + distance to the locked pack destination.
 */
import type { GameState } from './types.ts';

const CARDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type CompassCard = (typeof CARDS)[number];

export type PackDestGuide = {
  to: string;
  distM: number;
  card: CompassCard;
  /** Stable UI dirty-check. */
  sig: string;
};

/** 8-way compass card from world Δx/Δz (x=east, z=south in this map). */
export function compassCard(dx: number, dz: number): CompassCard {
  // atan2(dx, -dz): 0 = north (−z), clockwise
  const ang = Math.atan2(dx, -dz);
  const idx = Math.round((((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4))) % 8;
  return CARDS[idx]!;
}

/** Guide toward the pack's locked village center, or null if no pack / no dest / unknown village. */
export function packDestGuide(
  state: GameState,
  pid: string = state.activeId,
): PackDestGuide | null {
  const pack = state.market?.packs?.[pid];
  if (!pack?.to) return null;
  const v = state.villages.find((x) => x.id === pack.to);
  if (!v) return null;
  const p = state.player.position;
  const dx = v.center.x - p.x;
  const dz = v.center.z - p.z;
  const distM = Math.hypot(dx, dz);
  const card = compassCard(dx, dz);
  return {
    to: pack.to,
    distM,
    card,
    sig: `${pack.to}|${card}|${Math.round(distM)}`,
  };
}

/** Short chip: «Груз → lakeside NE 240м» / «Pack → lakeside NE 240m». */
export function packDestChipText(
  guide: PackDestGuide,
  locale: 'ru' | 'en',
  opts?: { phone?: boolean },
): string {
  const m = Math.round(guide.distM);
  // G200: phone omits village id — compass + meters fit the narrow mount bar
  if (opts?.phone) {
    return locale === 'ru' ? `Груз ${guide.card} ${m}м` : `Pack ${guide.card} ${m}m`;
  }
  if (locale === 'ru') return `Груз → ${guide.to} ${guide.card} ${m}м`;
  return `Pack → ${guide.to} ${guide.card} ${m}m`;
}

/** True when the mount chrome should use the compact phone chip. */
export function packChipPhoneWidth(widthPx: number): boolean {
  return widthPx > 0 && widthPx <= 420;
}

/** World point of the locked haul village (map marker), or null. */
export function packDestMapPoint(
  state: GameState,
  pid: string = state.activeId,
): { x: number; z: number; to: string } | null {
  const pack = state.market?.packs?.[pid];
  if (!pack?.to) return null;
  const v = state.villages.find((x) => x.id === pack.to);
  if (!v) return null;
  return { x: v.center.x, z: v.center.z, to: pack.to };
}
