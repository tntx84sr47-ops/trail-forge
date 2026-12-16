/**
 * WORLD MAP-REAL-15: village buildings as real footprints on the ×4 close-up map — size by type (the same solid radius the
 * walk collision uses, village-solids.ts), turned by the building's rot, finished = a roof, under construction = a dashed
 * outline. Round things (well, hearth, tower) are circles. Types without a solid (fields, palisade, gate, pier) are left to
 * their own layers.
 */
import { SOLID_R } from '@shared/world/village-solids.ts';
import { BUILDABLES, type BuildMat } from '@shared/data.ts';
import { hpOf, maxHp } from '@shared/building.ts';
import type { PlacedBuild } from '@shared/types.ts';

export interface MapBuilding {
  type: string; x: number; z: number; rot: number; stage: string;
  /** MAP-REAL-22: the village building's own state (VillageBuilding), all optional so plain plans still draw. */
  id?: string; level?: number; hp?: number; maxHp?: number; progress?: number; landmark?: boolean;
}

const ROOF: Record<string, string> = {
  house: '#b5643a', workshop: '#a0603a', forge: '#6e5a4a', market: '#c58a3a', warehouse: '#8a6a4a',
  hall: '#9a4a32', tower: '#7d7466', well: '#6fa8c8', hearth: '#d0662a', shrine: '#c9b27a',
};
const ROUND = new Set(['well', 'hearth', 'tower']);
const STAGES = ['plan', 'foundation', 'frame', 'walls', 'roof'];
const DAMAGED = 0.4;
export interface VillageHit { id: string; px: number; py: number; r: number }
export const mapBuildingsStats = { drawn: 0, building: 0, damaged: 0, landmarks: 0, hits: [] as VillageHit[] };

/** MAP-REAL-22: how far a village building is built, 0..1 over all five stages (each stage's progress runs 0..1). */
export function buildFraction(b: MapBuilding): number {
  if (b.stage === 'done') return 1;
  const i = Math.max(0, STAGES.indexOf(b.stage));
  return Math.max(0, Math.min(1, (i + Math.max(0, Math.min(1, b.progress ?? 0))) / STAGES.length));
}
/** MAP-REAL-22: a finished village building below 40 % of its strength (a landmark heals, it is never «damaged»). */
export function villageDamaged(b: MapBuilding): boolean {
  return b.stage === 'done' && !b.landmark && !!b.maxHp && (b.hp ?? b.maxHp) / b.maxHp < DAMAGED;
}
/** MAP-REAL-22: the card under a tapped village building — «Workshop · level 2 · 85%» or «House · building 40%». */
export function villageCardText(b: MapBuilding, name: string, w: { level: string; building: string; repair: string; kept: string; waits?: string; ready?: string }, short?: Partial<Record<string, number>> | null): string {
  if (b.stage !== 'done') return `${name} · ${w.building} ${Math.round(buildFraction(b) * 100)}%${short ? waitsText(short, w.waits ?? 'waits for', w.ready ?? 'has what it needs') : ''}`;
  const pct = b.maxHp ? Math.round((100 * Math.max(0, Math.min(b.maxHp, b.hp ?? b.maxHp))) / b.maxHp) : 100;
  return `${name} · ${w.level} ${b.level ?? 1} · ${pct}%${villageDamaged(b) ? ` · ${w.repair}` : ''}${b.landmark ? ` · ${w.kept}` : ''}`;
}
/** MAP-REAL-23: the village stock as small pictures, so the 9-year-old reads «waits for 🪵 6 🪨 2» without a word list. */
export const STOCK_ICON: Record<string, string> = { wood: '🪵', stone: '🪨', fiber: '🌾', food: '🍞', hide: '🦌', tools: '🔨', goods: '📦', coins: '🪙' };
/** MAP-REAL-23: « · waits for 🪵 6 🪨 2» from projectShortage, or « · has what it needs» when the stage is stocked. */
export function waitsText(short: Partial<Record<string, number>>, waits: string, ready: string): string {
  const parts = Object.entries(short).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${STOCK_ICON[k] ?? k} ${n}`);
  return parts.length ? ` · ${waits} ${parts.join(' ')}` : ` · ${ready}`;
}
/** Every footprint key the static map layer must redraw on: stage steps, progress tenths, damage, level. */
export function villageStateKey(list: readonly MapBuilding[]): string {
  let h = 0;
  for (const b of list) h = (h * 31 + STAGES.indexOf(b.stage) * 7 + Math.floor(buildFraction(b) * 10) * 3 + (villageDamaged(b) ? 11 : 0) + (b.level ?? 1)) | 0;
  return `${list.length}.${h >>> 0}`;
}

/** Returns the number of footprints drawn. MAP-REAL-22: a building in progress fills from the middle as it grows, a damaged
 *  one gets a red ring, a landmark a gold double edge; tap targets go to mapBuildingsStats.hits. */
export function drawBuildings(ctx: CanvasRenderingContext2D, list: readonly MapBuilding[], X: (x: number) => number, Z: (z: number) => number, k: number): number {
  let n = 0;
  let wip = 0;
  let dmg = 0;
  let keep = 0;
  const hits: VillageHit[] = [];
  ctx.save();
  ctx.lineJoin = 'round';
  for (const b of list) {
    const r0 = SOLID_R[b.type];
    if (!r0) continue;
    const r = Math.max(2, r0 * k); // px; never smaller than a dot
    const x = X(b.x), y = Z(b.z);
    const done = b.stage === 'done';
    const shape = (s: number) => {
      ctx.beginPath();
      if (ROUND.has(b.type)) ctx.arc(x, y, r * s, 0, Math.PI * 2);
      else {
        const h = r * 0.88 * s; // a square inside the solid circle, turned like the 3D building
        const c = Math.cos(b.rot), sn = Math.sin(b.rot);
        ([[-h, -h], [h, -h], [h, h], [-h, h]] as const).forEach(([u, v], i) => {
          const px = x + u * c + v * sn, py = y - u * sn + v * c;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        });
        ctx.closePath();
      }
    };
    shape(1);
    if (done) {
      ctx.fillStyle = ROOF[b.type] ?? '#a2552e';
      ctx.fill();
      ctx.strokeStyle = '#3d2a14';
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.stroke();
      if (b.landmark && r > 4) { // kept by the world: a thin gold edge just inside
        keep++;
        shape(0.78);
        ctx.strokeStyle = 'rgba(232,190,90,.95)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      if (villageDamaged(b)) {
        dmg++;
        ctx.strokeStyle = 'rgba(192,57,43,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.25 + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(241,226,192,.55)';
      ctx.fill();
      ctx.strokeStyle = '#6b3a1e';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      const f = buildFraction(b);
      if (f > 0.02 && r > 3) { // what is built so far, growing from the middle (area ∝ progress)
        shape(Math.sqrt(f) * 0.92);
        ctx.fillStyle = ROOF[b.type] ?? '#a2552e';
        ctx.globalAlpha = 0.8;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      wip++;
    }
    if (b.id) hits.push({ id: b.id, px: x, py: y, r: Math.max(8, r * 1.1) });
    n++;
  }
  ctx.restore();
  mapBuildingsStats.drawn = n;
  mapBuildingsStats.building = wip;
  mapBuildingsStats.damaged = dmg;
  mapBuildingsStats.landmarks = keep;
  mapBuildingsStats.hits = hits;
  return n;
}

/** MAP-REAL-22: the village building under a tap (nearest centre inside its target), or null. */
export function villageAtTap(hits: readonly VillageHit[], px: number, py: number): VillageHit | null {
  let best: VillageHit | null = null;
  let bd = Infinity;
  for (const h of hits) {
    const d = Math.hypot(px - h.px, py - h.py);
    if (d <= h.r && d < bd) { bd = d; best = h; }
  }
  return best;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapBuildings?: unknown }).__tfMapBuildings = mapBuildingsStats;

// ==== MAP-REAL-18: the family's own builds (st.builds) on the ×4 close-up ====
// Every placed piece — foundations, walls, doors, roofs, the tent, the fire, benches, the pen, farm plots — is drawn at its
// real size (data/buildables.json), turned by its rot, coloured by material. Floors first, then walls, roofs last, so a
// finished house reads as a roof with its walls round it, like an old estate plan. A worn piece (below 40 % of its
// material's strength) is paler with a dashed edge — «needs repair». Village pieces (stage / villageBuildingType) are left
// to drawBuildings above, so nothing is drawn twice.

const SIZE = new Map(BUILDABLES.map((b) => [b.id as string, b.size]));
const MAT_FILL: Record<BuildMat, string> = { wood: '#9a6b3c', stone: '#a29d90', metal: '#6f7882' };
const MAT_EDGE: Record<BuildMat, string> = { wood: '#4a2f16', stone: '#4c4840', metal: '#2e343a' };
/** Draw order: ground pieces, then the things standing on them, then walls, then roofs over everything. */
const LAYER: Record<string, number> = { farm_plot: 0, pen: 0, foundation: 1, stairs: 1, bed: 2, crate: 2, workbench: 2, workbench_2: 2, workbench_3: 2, furnace: 2, cart: 2, ward_cabinet: 2, vice: 2, grindstone: 2, tanning_rack: 2, campfire: 2, tent: 3, cabin: 3, wall: 3, door: 3, window: 3, gate: 3, roof: 4 };
const WORN = 0.4;

export interface BuildHit { uid: string; px: number; py: number; r: number }
export const mapBuildsStats = { drawn: 0, worn: 0, roofs: 0, hits: 0 };

/** The pieces this map draws: the family's and native camps' own, not the villages' planned buildings. */
export function mapBuilds(list: readonly PlacedBuild[]): PlacedBuild[] {
  return list.filter((b) => !b.stage && !b.villageBuildingType && SIZE.has(b.id));
}

/** Changes when a piece is added, removed, upgraded or wears past the repair line — the static map layer's cache key. */
export function buildsKey(list: readonly PlacedBuild[]): string {
  let n = 0;
  let h = 0;
  for (const b of mapBuilds(list)) {
    n++;
    const worn = hpOf(b) / maxHp(b.mat) < WORN ? 1 : 0;
    h = (h * 31 + Math.round(b.x * 2) * 7 + Math.round(b.z * 2) * 13 + b.mat.length * 3 + worn) | 0;
  }
  return `${n}.${h >>> 0}`;
}

/** Draws the pieces inside the visible square and returns their tap targets (screen px). */
export function drawPlayerBuilds(ctx: CanvasRenderingContext2D, list: readonly PlacedBuild[], X: (x: number) => number, Z: (z: number) => number, k: number, side: number, stats = true): BuildHit[] {
  const hits: BuildHit[] = [];
  let worn = 0;
  let roofs = 0;
  const vis = mapBuilds(list)
    .filter((b) => { const x = X(b.x), y = Z(b.z); return x > -20 && y > -20 && x < side + 20 && y < side + 20; })
    .sort((a, b) => (LAYER[a.id] ?? 2) - (LAYER[b.id] ?? 2) || a.y - b.y);
  ctx.save();
  ctx.lineJoin = 'round';
  for (const b of vis) {
    const [sw, , sd] = SIZE.get(b.id)!;
    const x = X(b.x), y = Z(b.z);
    const hu = Math.max(0.7, (sw * k) / 2), hv = Math.max(0.6, (sd * k) / 2); // px half sizes; a wall stays a visible line
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    const low = hpOf(b) / maxHp(b.mat) < WORN;
    if (low) worn++;
    ctx.globalAlpha = low ? 0.55 : 1;
    ctx.beginPath();
    if (b.id === 'campfire') ctx.arc(x, y, Math.max(1.5, hu), 0, Math.PI * 2);
    else {
      ([[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]] as const).forEach(([u, v], i) => {
        const px = x + u * c + v * s, py = y - u * s + v * c;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.closePath();
    }
    const fill = b.id === 'campfire' ? '#e0702a' : b.id === 'farm_plot' ? '#6f5a2e' : b.id === 'tent' ? '#d9c79a' : b.id === 'roof' ? (b.mat === 'wood' ? '#8a4a2a' : b.mat === 'stone' ? '#6d6a66' : '#55606b') : b.id === 'door' || b.id === 'gate' ? '#5a3a1c' : MAT_FILL[b.mat];
    if (b.id === 'pen') {
      ctx.strokeStyle = MAT_EDGE.wood;
      ctx.lineWidth = 1;
      ctx.setLineDash(low ? [1.5, 1.5] : []);
      ctx.stroke();
    } else {
      ctx.fillStyle = fill;
      ctx.fill();
      if (hu > 1.2 && hv > 1.2) {
        ctx.strokeStyle = MAT_EDGE[b.mat];
        ctx.lineWidth = 0.7;
        ctx.setLineDash(low ? [1.5, 1.5] : []);
        ctx.stroke();
      }
    }
    if (b.id === 'roof' || b.id === 'tent') { // a ridge line along the piece, so roofs read as roofs, not floors
      roofs++;
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(40,22,10,.7)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x - hu * c, y + hu * s);
      ctx.lineTo(x + hu * c, y - hu * s);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    hits.push({ uid: b.uid, px: x, py: y, r: Math.max(6, Math.hypot(hu, hv)) });
  }
  ctx.restore();
  if (!stats) return hits; // MAP-REAL-20: the HUD minimap draws every frame and must not overwrite the map's numbers
  mapBuildsStats.drawn = vis.length;
  mapBuildsStats.worn = worn;
  mapBuildsStats.roofs = roofs;
  mapBuildsStats.hits = hits.length;
  return hits;
}

/** The nearest piece under a tap, the smallest first so a bench inside a house can still be picked. */
export function buildAtTap(hits: readonly BuildHit[], px: number, py: number): BuildHit | null {
  let best: BuildHit | null = null;
  let bd = Infinity;
  for (const h of hits) {
    const d = Math.hypot(px - h.px, py - h.py);
    if (d <= h.r && d + h.r * 0.25 < bd) { bd = d + h.r * 0.25; best = h; }
  }
  return best;
}

/** MAP-REAL-19: which way a piece lies from you on the map (north up: −z is up the page). */
export function mapArrow(dx: number, dz: number): string {
  const a = Math.atan2(dx, -dz); // 0 = up the map, clockwise
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]!;
}

/** «Wall · Stone · 72 %» — what the card under a tapped piece says (tr = i18n t; repair = «needs repair» in the player's
 *  language). MAP-REAL-19: with `from` (where you stand) it adds how far and which way, «· 14 m ↗», when ≥ 2 m away. */
export function buildCardText(b: PlacedBuild, tr: (key: string) => string, repair: string, from?: { x: number; z: number }, m = 'm'): string {
  const pct = Math.round((100 * Math.max(0, Math.min(maxHp(b.mat), hpOf(b)))) / maxHp(b.mat));
  const fix = pct / 100 < WORN ? ` · ${repair}` : '';
  const d = from ? Math.hypot(b.x - from.x, b.z - from.z) : 0;
  const way = from && d >= 2 ? ` · ${Math.round(d)} ${m} ${mapArrow(b.x - from.x, b.z - from.z)}` : '';
  return `${tr(`bld.${b.id}`)} · ${tr(`mat.${b.mat}`)} · ${pct}%${fix}${way}`;
}

/** MAP-REAL-19: the pieces that need repair (below the worn line), for the map's pulsing red rings. */
export function wornBuilds(list: readonly PlacedBuild[]): PlacedBuild[] {
  return mapBuilds(list).filter((b) => hpOf(b) / maxHp(b.mat) < WORN);
}

/** MAP-REAL-19: a soft pulsing red ring round each worn piece on the close-up; returns how many are on the map. */
export function drawWornRings(ctx: CanvasRenderingContext2D, list: readonly PlacedBuild[], X: (x: number) => number, Z: (z: number) => number, k: number, side: number, t: number): number {
  let n = 0;
  ctx.save();
  for (const b of wornBuilds(list)) {
    const x = X(b.x), y = Z(b.z);
    if (x < -10 || y < -10 || x > side + 10 || y > side + 10) continue;
    const [sw, , sd] = SIZE.get(b.id)!;
    const r = Math.max(7, (Math.hypot(sw, sd) * k) / 2 + 4) + 2 * Math.sin(t * 4);
    ctx.strokeStyle = 'rgba(192,57,43,.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    n++;
  }
  ctx.restore();
  return n;
}

/** MAP-REAL-21: the minimap's «🔧 N» chip asks the world map to open on a worn piece (detail: MapRepairDetail). */
export const MAP_REPAIR_EVENT = 'tf:map-repair';
export interface MapRepairDetail { uid: string; x: number; z: number; /** MAP-REAL-23: a damaged village building (uid = its id) */ village?: boolean }

/** MAP-REAL-23: what the 🔧 chip counts and points at — the family's worn pieces and damaged village buildings in range. */
export function repairTargets(st: { builds?: readonly PlacedBuild[]; villages: readonly { buildings: readonly MapBuilding[] }[] }, from: { x: number; z: number }, range: number): MapRepairDetail[] {
  const out: (MapRepairDetail & { d: number })[] = [];
  for (const b of wornBuilds(st.builds ?? [])) out.push({ uid: b.uid, x: b.x, z: b.z, d: Math.hypot(b.x - from.x, b.z - from.z) });
  for (const v of st.villages) for (const b of v.buildings) if (b.id && villageDamaged(b)) out.push({ uid: b.id, x: b.x, z: b.z, village: true, d: Math.hypot(b.x - from.x, b.z - from.z) });
  return out.filter((t) => t.d <= range).sort((a, b) => a.d - b.d).map(({ d: _d, ...t }) => t);
}

/** MAP-REAL-21: the worn piece nearest to you within `range` metres (the chip's target), or null. */
export function nearestWorn(list: readonly PlacedBuild[], from: { x: number; z: number }, range = Infinity): PlacedBuild | null {
  let best: PlacedBuild | null = null;
  let bd = range;
  for (const b of wornBuilds(list)) {
    const d = Math.hypot(b.x - from.x, b.z - from.z);
    if (d <= bd) { bd = d; best = b; }
  }
  return best;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapBuilds?: unknown }).__tfMapBuilds = mapBuildsStats;
// ==== MAP-REAL-18 end ====
