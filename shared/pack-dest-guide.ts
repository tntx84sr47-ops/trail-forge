/**
 * G198: ArcheAge-style haul compass — bearing + distance to the locked pack destination.
 * G203: near / ready phases when approaching the deliver zone.
 */
import { MARKET_PAD } from './market.ts';
import type { GameState } from './types.ts';

const CARDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type CompassCard = (typeof CARDS)[number];

/** travel = en route; near = closing in; ready = inside market pad (can Deliver). */
export type PackDestPhase = 'travel' | 'near' | 'ready';

/** Approach band outside the deliver radius (multiplies village radius+pad). */
export const PACK_NEAR_MUL = 2.5;

export type PackDestGuide = {
  to: string;
  distM: number;
  card: CompassCard;
  /** G203: approach phase for chip copy / CSS. */
  phase: PackDestPhase;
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

/** Deliver / near / travel phase from distance vs village radius. */
export function packDestPhaseOf(distM: number, villageRadius: number): PackDestPhase {
  const readyR = villageRadius + MARKET_PAD;
  if (distM <= readyR) return 'ready';
  if (distM <= readyR * PACK_NEAR_MUL) return 'near';
  return 'travel';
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
  const phase = packDestPhaseOf(distM, v.radius);
  return {
    to: pack.to,
    distM,
    card,
    phase,
    sig: `${pack.to}|${card}|${Math.round(distM)}|${phase}`,
  };
}

/** Short chip: travel / near / ready copy for the haul. */
export function packDestChipText(
  guide: PackDestGuide,
  locale: 'ru' | 'en',
  opts?: { phone?: boolean },
): string {
  const ru = locale === 'ru';
  // G203: ready to Deliver at market
  if (guide.phase === 'ready') return ru ? 'Сдать груз!' : 'Deliver pack!';
  if (guide.phase === 'near') {
    const m = Math.round(guide.distM);
    if (opts?.phone) return ru ? `Близко ${m}м` : `Near ${m}m`;
    return ru ? `Близко → ${guide.to} ${m}м` : `Near → ${guide.to} ${m}m`;
  }
  const m = Math.round(guide.distM);
  // G200: phone omits village id — compass + meters fit the narrow mount bar
  if (opts?.phone) {
    return ru ? `Груз ${guide.card} ${m}м` : `Pack ${guide.card} ${m}m`;
  }
  return ru ? `Груз → ${guide.to} ${guide.card} ${m}м` : `Pack → ${guide.to} ${guide.card} ${m}m`;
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

/** G204: endpoints for a trail route to the haul village (map dashed path). */
export function packHaulRouteEnds(
  state: GameState,
  pid: string = state.activeId,
): { from: { x: number; z: number }; to: { x: number; z: number }; destId: string } | null {
  const dest = packDestMapPoint(state, pid);
  if (!dest) return null;
  const p = state.player.position;
  return {
    from: { x: p.x, z: p.z },
    to: { x: dest.x, z: dest.z },
    destId: dest.to,
  };
}

/** True when a cached trail route should be recomputed (moved ≥15 m or dest changed). */
export function haulRouteNeedsRefresh(
  cached: { gx: number; gz: number; px: number; pz: number } | null,
  ends: { from: { x: number; z: number }; to: { x: number; z: number } },
  moveM = 15,
): boolean {
  if (!cached) return true;
  if (cached.gx !== ends.to.x || cached.gz !== ends.to.z) return true;
  return Math.hypot(ends.from.x - cached.px, ends.from.z - cached.pz) > moveM;
}

/**
 * G218: world-map haul ring accent from approach phase (pulse faster near, solid when ready).
 */
export type PackHaulMapAccent = {
  r: number;
  lineW: number;
  stroke: string;
  labelRu: string;
  labelEn: string;
};

export function packHaulMapAccent(
  phase: PackDestPhase | null | undefined,
  tSec: number,
): PackHaulMapAccent {
  if (phase === 'ready') {
    return {
      r: 16,
      lineW: 3.5,
      stroke: '#e8b84a',
      labelRu: 'Сдать',
      labelEn: 'Deliver',
    };
  }
  if (phase === 'near') {
    return {
      r: 13 + 3 * Math.sin(tSec * 5),
      lineW: 3,
      stroke: '#d4a020',
      labelRu: 'Близко',
      labelEn: 'Near',
    };
  }
  return {
    r: 12 + 2 * Math.sin(tSec * 3),
    lineW: 2.5,
    stroke: '#c4a15a',
    labelRu: 'Груз',
    labelEn: 'Pack',
  };
}

/**
 * G219: minimap haul marker/chevron size + color from approach phase.
 */
export function packMinimapHaulStyle(phase: PackDestPhase | null | undefined): {
  fill: string;
  stroke: string;
  r: number;
  tip: number;
  wing: number;
} {
  if (phase === 'ready') {
    return { fill: '#ffe08a', stroke: '#c49028', r: 5.5, tip: 8, wing: 5.5 };
  }
  if (phase === 'near') {
    return { fill: '#f6d060', stroke: '#b88620', r: 4.8, tip: 7.5, wing: 5.2 };
  }
  return { fill: '#f3d27a', stroke: '#a87830', r: 4, tip: 7, wing: 5 };
}

/**
 * G216: one-shot approach sting when haul phase first enters near or ready.
 * travel→near → pack-near; *→ready (first time) → pack-ready; leaving ready/near is silent.
 */
export function packApproachSound(
  prev: PackDestPhase | null,
  next: PackDestPhase | null,
): 'pack-near' | 'pack-ready' | null {
  if (!next || next === 'travel') return null;
  if (next === 'ready' && prev !== 'ready') return 'pack-ready';
  if (next === 'near' && prev !== 'near' && prev !== 'ready') return 'pack-near';
  return null;
}

/**
 * G208: clamp a minimap point to the disc edge so far haul dests stay as a rim arrow.
 * (mx,my) is already in heading-up screen space; (cx,cy) is the disc center.
 */
export function clampToMinimapEdge(
  mx: number,
  my: number,
  cx: number,
  cy: number,
  edgeR: number,
): { x: number; y: number; onEdge: boolean } {
  const dx = mx - cx;
  const dy = my - cy;
  const d = Math.hypot(dx, dy);
  if (d <= edgeR || d < 1e-6) return { x: mx, y: my, onEdge: false };
  const s = edgeR / d;
  return { x: cx + dx * s, y: cy + dy * s, onEdge: true };
}
