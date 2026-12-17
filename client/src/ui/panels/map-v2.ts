/**
 * T-36 A3 — world v2 map screen. In a v2 world a tap on the minimap opens the whole map:
 * region polygons, rivers and the lake, every trail (coloured by surface), villages, places, the camp,
 * all members of the family (you = arrow) and the current quest goal. v1 worlds keep the old minimap tap.
 * Self-contained overlay (no hud.ts changes); the map is drawn from the same shared v2 model the rules use.
 */
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { mainTarget } from './q1-data';
import { findsByRegion, findsClaimed } from '@shared/world/region-packs.ts';
import { regionList, type World2Model } from '@shared/world/index.ts';
import { trailRoute, type P2 } from '@shared/world/path.ts';
import { world2Spaces } from '@shared/world/spaces.ts';
import {
  haulRouteNeedsRefresh,
  packDestGuide,
  packDestMapPoint,
  packHaulMapAccent,
  packHaulRouteEnds,
} from '@shared/pack-dest-guide.ts';
import { seasonalBias } from '@shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '@shared/liveops/seasonal-chip.ts';
import { getLocale, t as tr } from '../../i18n';
import { labelHits, mapTapToWorld, shortVillage, mapWalkAllowed, placeLabel, placeLabelAt, shortName, viewTapToWorld, type MapBox, type MapView } from '@shared/world/map-walk.ts';
import { FERRY_ID, pierTimes } from '@shared/world/docks.ts'; // W38
import { besideCompanion, companionAtTap, mapCompanions, type CompanionHit } from '@shared/world/map-companions.ts'; // W47
import { horseFar } from '@shared/world/minimap-edge.ts'; // W55
import { stableGate, stabledHorses, stables } from '@shared/world/stables.ts'; // W74 + W75
import { horseIdentity, horseName } from '@shared/world/horse-life.ts'; // W76
import { roadsideSights } from '@shared/world/roadside.ts'; // W77
import { drinkTarget } from '@shared/world/map-drink.ts'; // W79
import { walkRoute } from '@shared/world/walk-v2.ts';
import { bondCallMax } from '@shared/horse-bond.ts'; // ==== LEAD ==== HORSE-2 4c
import { showSwimButton, swimWalkTarget } from '@shared/world/diving-stone.ts'; // W64
import { drawKidV1Base, kidV1Builds, kidV1LabelBoxes, kidV1View } from './map-v1-kid';
import { drawMapStraw, strawHits } from './map-straw'; // S-fbcf548 + W81
import { drawLairCard, drawMapLairs, lairCardTap, lairTapTo } from '../../combat/map-lairs'; // ==== COMBAT ==== MAP-LAIRS (+ MAP-LAIRS-2 tap, -3 card)
import { onReliefReady, reliefCanvas, reliefCanvasV1, reliefCanvasWindow, RES, RES_ZOOM } from './map-relief'; // MAP-REAL (+ MAP-REAL-2 v1, -7 zoom)
import { treeCtx } from '@shared/world/region-trees.ts'; // MAP-REAL-5
import { coarseWoods, woodsCoverAt } from '@shared/world/map-woods.ts'; // MAP-REAL-5 (+9 v1; W126: v1 through v1MapWoodsAt)
import { v1MapWoodsAt, v1TreesVersion } from '../../render/world2/v1-countryside-env.ts'; // W125 V1-MAP-WOODS
import { v1WoodsKnownVersion } from '../../render/world2/v1-woodland.ts'; // W128 V1-WOODS-FOUND
import { drawFarm, farmFor, FIELD_TINT, mapFieldsStats } from './map-fields'; // MAP-REAL-11
import { chipTapAt } from '../minimap-relief'; // MAP-REAL-21
import { stopWayTapAt } from '../minimap-horse'; // MAP-REAL-40
import { buildAtTap, buildCardText, buildsKey, drawBuildings, drawPlayerBuilds, drawWornRings, MAP_REPAIR_EVENT, mapBuildingsStats, villageAtTap, villageCardText, villageStateKey, type BuildHit, type MapRepairDetail } from './map-buildings';
import { cartRoadKeys, CART_WEATHER, cartCrossings, ROAD_PACE, roadAhead, roadLeft } from '@shared/world/caravan-route.ts'; // MAP-REAL-26 (-27: ETA, -28: crossings)
import { crossingText } from '@shared/world/cart-crossings.ts'; // MAP-REAL-28
import type { CaravanState } from '@shared/villages/types.ts';
import { etaText } from './map-life'; // MAP-REAL-27
import { goalLabel, goalWay, updateGoalWay, wayProgress, wayView, wayAhead, wayTime, minutesText, travelText, WALK_SPEED, RIDE_SPEED } from './map-way'; // MAP-REAL-37 (-38: travel time)
import { drawOurCart, ourCartAtTap, ourCartStats, ourCartText, cartWay, updateCartWay, toggleCartWay, drawCartWay } from './map-our-cart'; // MAP-REAL-33 (-34: the way to it)
import { mudColours, puddleSpots, roadWet, wetLevel } from './map-road-wet'; // MAP-REAL-32
import { firstMapTap } from './map-taps'; // MAP-REAL-30
import { bridgeAtTap, bridgeCardText, drawBridges, noteBridges, type BridgeHit, type MapBridge } from './map-bridges'; // MAP-REAL-29
import { caravanAtTap, caravanCardText, drawCaravans, drawPeople, mapLifeStats } from './map-life'; // MAP-REAL-24 (-25: cart cards)
import { kitName } from './build-ext'; // MAP-REAL-22: the village building names (read only)
import { projectShortage } from '@shared/villages/sim.ts'; // MAP-REAL-23 // MAP-REAL-15 (-18: the family's builds)
import { drawHomes, HOME_TINT, homesFor, homesKey, mapHomesStats } from './map-homesteads'; // MAP-REAL-13
import { drawGlyph, drawLighthouse, drawMangroves, GLYPH, glyphR, lightR, mapPlacesStats, placesFor } from './map-places'; // MAP-REAL-12
import { crumbTrail, drawCrumbs, recordCrumb } from './map-breadcrumbs'; // W101 (S-2b31e8d)

const L = (ru: string, en: string): string => (getLocale() === 'ru' ? ru : en);
const OUR_CART = 'our-cart'; // MAP-REAL-33: the card id of the family's own cart

/** MAP-REAL-5: a printed-map scale bar in the bottom-right corner (a round length near a fifth of the map); MAP-REAL-6:
 *  `raised` above a child's «Go to the goal» button, which sits in that corner. */
export function scaleBarMetres(pxPerM: number, side: number): number {
  const want = (side * 0.2) / pxPerM;
  const nice = [10, 20, 25, 50, 100, 200, 250, 500, 1000]; // MAP-REAL-19: short lengths for the ×8 home step
  return nice.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
}
function drawScaleBar(ctx: CanvasRenderingContext2D, side: number, k: number, raised = false): void {
  const m = scaleBarMetres(k, side);
  const len = m * k;
  const fs = Math.max(9, Math.round(side / 40));
  const x1 = side - 12;
  const x0 = x1 - len;
  const y = raised ? side - 58 : side - 12;
  const hgt = Math.max(3, Math.round(fs / 3));
  const label = L(`${m} м`, `${m} m`);
  ctx.font = `600 ${fs}px Georgia, serif`;
  ctx.fillStyle = 'rgba(246,238,214,.78)'; // paper backing, so it reads on any relief
  ctx.fillRect(x0 - 6, y - hgt - fs - 6, len + 12, hgt + fs + 10);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f6eed6' : '#3b2c1a';
    ctx.fillRect(x0 + (len / 4) * i, y - hgt, len / 4, hgt);
  }
  ctx.strokeStyle = '#3b2c1a';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y - hgt, len, hgt);
  ctx.fillStyle = '#3b2c1a';
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'left';
  ctx.fillText('0', x0, y - hgt - 2);
  ctx.textAlign = 'right';
  ctx.fillText(label, x1, y - hgt - 2);
  canvas2dScale.m = m;
  canvas2dScale.px = Math.round(len);
  canvas2dScale.label = label;
}
/**
 * MAP-REAL-7: a small printed legend for the relief map — woods, trail, river, contour line — on a paper chip at the
 * bottom left, above the world-switch button (bottom-left corner); its box goes to `mapLegend` (test hook).
 */
export const mapLegend = { shown: false, items: [] as string[], box: [0, 0, 0, 0] as [number, number, number, number] };
function drawMapLegend(ctx: CanvasRenderingContext2D, side: number, fields = false, more: { light?: boolean; mangroves?: boolean; gardens?: boolean; cartRoads?: boolean } = {}): void {
  const fs = Math.max(9, Math.round(side / 42));
  const all: [string, (x: number, y: number) => void][] = [
    [
      L('Лес', 'Woods'),
      (x, y) => {
        ctx.fillStyle = '#6f8f58';
        ctx.fillRect(x, y - fs * 0.35, fs * 1.3, fs * 0.7);
        ctx.fillStyle = '#4a6a3a';
        for (const [dx, dy] of [[0.2, -0.15], [0.6, 0.12], [1.0, -0.1], [0.4, 0.2], [0.85, 0.22]] as const) ctx.fillRect(x + dx * fs, y + dy * fs - 1, 2, 2);
      },
    ],
    [
      L('Тропа', 'Trail'),
      (x, y) => {
        ctx.strokeStyle = '#9b7448';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 2);
        ctx.quadraticCurveTo(x + fs * 0.65, y - 4, x + fs * 1.3, y + 1);
        ctx.stroke();
      },
    ],
    [
      L('Дорога', 'Cart road'), // MAP-REAL-31
      (x, y) => {
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(112,82,46,.85)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + 1);
        ctx.quadraticCurveTo(x + fs * 0.65, y - 3, x + fs * 1.3 - 1, y + 1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(214,184,132,.95)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      },
    ],
    [
      L('Река', 'River'),
      (x, y) => {
        ctx.strokeStyle = '#6fa8c8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y - 1);
        ctx.quadraticCurveTo(x + fs * 0.65, y + 4, x + fs * 1.3, y - 1);
        ctx.stroke();
      },
    ],
    [
      L('Поля', 'Fields'), // MAP-REAL-11
      (x, y) => {
        const w = fs * 1.3 / 3;
        (['wheat', 'oats', 'plough'] as const).forEach((c, i) => {
          ctx.fillStyle = FIELD_TINT[c];
          ctx.fillRect(x + i * w, y - fs * 0.35, w - 1, fs * 0.7);
        });
      },
    ],
    [
      L('Сады', 'Gardens'), // MAP-REAL-13
      (x, y) => {
        ctx.fillStyle = HOME_TINT.garden;
        ctx.fillRect(x, y - fs * 0.35, fs * 0.55, fs * 0.7);
        ctx.fillStyle = HOME_TINT.orchard;
        ctx.fillRect(x + fs * 0.65, y - fs * 0.35, fs * 0.65, fs * 0.7);
        ctx.fillStyle = HOME_TINT.tree;
        for (const [dx, dy] of [[0.78, -0.15], [1.05, -0.15], [0.9, 0.15], [1.17, 0.15]] as const) ctx.fillRect(x + dx * fs - 1, y + dy * fs - 1, 2, 2);
        ctx.strokeStyle = HOME_TINT.gardenRow;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const dy of [-0.15, 0.1]) { ctx.moveTo(x + 1, y + dy * fs); ctx.lineTo(x + fs * 0.55 - 1, y + dy * fs); }
        ctx.stroke();
      },
    ],
    [
      L('Мангры', 'Mangroves'), // MAP-REAL-12
      (x, y) => {
        ctx.fillStyle = 'rgba(38,72,44,.85)';
        for (const [dx, dy] of [[0.15, -0.1], [0.45, 0.15], [0.75, -0.15], [1.05, 0.1], [0.3, 0.3], [0.9, 0.3]] as const) {
          ctx.beginPath();
          ctx.arc(x + dx * fs, y + dy * fs, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    ],
    [L('Маяк', 'Lighthouse'), (x, y) => drawLighthouse(ctx, x + fs * 0.65, y + fs * 0.1, fs * 0.45)], // MAP-REAL-12
    [
      L('Горизонтали', 'Contours'),
      (x, y) => {
        ctx.strokeStyle = 'rgba(70,50,25,.55)';
        ctx.lineWidth = 1;
        for (const r of [0.3, 0.55]) {
          ctx.beginPath();
          ctx.ellipse(x + fs * 0.65, y, fs * r * 1.2, fs * r * 0.6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
    ],
  ];
  const off = new Set([fields ? '' : L('Поля', 'Fields'), more.mangroves ? '' : L('Мангры', 'Mangroves'), more.light ? '' : L('Маяк', 'Lighthouse'), more.gardens ? '' : L('Сады', 'Gardens'), more.cartRoads ? '' : L('Дорога', 'Cart road')]); // MAP-REAL-11/12
  const items = all.filter(([t]) => !off.has(t)); // only what this world has
  ctx.font = `600 ${fs}px Georgia, serif`;
  const sw = fs * 1.3 + 5;
  const colW = Math.max(...items.map(([t]) => ctx.measureText(t).width)) + sw + 10;
  const rowH = fs + 5;
  const w = colW * 2 + 6;
  const h = rowH * Math.ceil(items.length / 2) + 6;
  const x0 = 12;
  const y0 = side - 58 - h;
  ctx.fillStyle = 'rgba(246,238,214,.82)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(90,70,40,.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  items.forEach(([t, icon], i) => {
    const x = x0 + 5 + (i % 2) * colW;
    const y = y0 + 3 + rowH * Math.floor(i / 2) + rowH / 2;
    icon(x, y);
    ctx.fillStyle = '#3b2c1a';
    ctx.fillText(t, x + sw, y);
  });
  mapLegend.shown = true;
  mapLegend.items = items.map(([t]) => t);
  mapLegend.box = [Math.round(x0), Math.round(y0), Math.round(w), Math.round(h)];
}
/** MAP-REAL-5 test hook (window.__tfMapScale). */
export const canvas2dScale = { m: 0, px: 0, label: '' };
if (typeof window !== 'undefined') (window as unknown as { __tfMapScale?: unknown; __tfMapLegend?: unknown }).__tfMapScale = canvas2dScale;
if (typeof window !== 'undefined') (window as unknown as { __tfMapLegend?: unknown }).__tfMapLegend = mapLegend;

/** G133: short door labels for the 8 COMBAT dungeons (map-v2 markers). */
const DUNGEON_NAME: Record<string, [string, string]> = {
  flooded_shrine: ['Затопленный храм', 'Flooded Shrine'],
  root_caves: ['Корневые пещеры', 'Root Caves'],
  old_mines: ['Старые шахты', 'Old Mines'],
  mangrove_maze: ['Мангровый лабиринт', 'Mangrove Maze'],
  sunken_galleon: ['Затонувший галеон', 'Sunken Galleon'],
  soot_fort: ['Форт Сажи', 'Soot Fort'],
  the_sink: ['Провал', 'The Sink'],
  moon_glade: ['Лунная поляна', 'Moon Glade'],
};

const REGION_NAME: Record<string, [string, string]> = {
  lake: ['Озеро', 'Lake'],
  forest: ['Лес', 'Forest'],
  meadow: ['Луга', 'Meadows'],
  ridge: ['Хребет', 'Ridge'],
  lighthouse: ['Побережье', 'Coast'],
};
const REGION_FILL: Record<string, string> = {
  lake: '#b9d3b0',
  forest: '#8fb27f',
  meadow: '#d7d79a',
  ridge: '#bdb6a6',
  lighthouse: '#e6d6a6',
};
const ROAD_COLOR: Record<string, string> = {
  stone: '#7d776d',
  stone_steps: '#6b655c',
  gravel: '#9a8f7c',
  sand: '#c8a46a',
  boardwalk: '#8a6440',
  bridge: '#8a6440',
  bridge_or_ferry: '#8a6440',
  karst: '#a49d8d',
  grass: '#7f8f4f',
};
/** W73: how long a tapped short door name shows in full (ms). */
const FULL_NAME_MS = 2000;

/** W74: the nearest spot to (px, py) where a w×h badge covers no box and stays on the map: rings of 12 angles
 *  outward; if every spot is taken, the one that covers the least. */
function clearSpot(px: number, py: number, w: number, h: number, boxes: readonly MapBox[], side: number): { x: number; y: number; c?: number } {
  const cover = (x: number, y: number) =>
    boxes.reduce((a, b) => a + Math.max(0, Math.min(x + w / 2, b.x1) - Math.max(x - w / 2, b.x0)) * Math.max(0, Math.min(y + h / 2, b.y1) - Math.max(y - h / 2, b.y0)), 0);
  let best = { x: px, y: py, c: Infinity };
  for (let r = 0; r <= 48; r += 6) {
    for (let k = 0; k < (r ? 12 : 1); k++) {
      const a = (k / 12) * Math.PI * 2 + Math.PI / 2;
      const x = px + Math.cos(a) * r;
      const y = py + Math.sin(a) * r;
      if (x - w / 2 < 1 || x + w / 2 > side - 1 || y - h / 2 < 1 || y + h / 2 > side - 1) continue;
      const c = cover(x, y);
      if (c === 0) return { x, y, c: 0 };
      if (c < best.c) best = { x, y, c };
    }
  }
  return { x: best.x, y: best.y, c: best.c };
}

const VILLAGE_NAME: Record<string, [string, string]> = {
  lakeside: ['Приозёрная', 'Lakeside'],
  forest: ['Лесная', 'Forest village'],
  meadow: ['Луговая', 'Meadow village'],
  ridge: ['Горная', 'Ridge village'],
  'florida-coast': ['Береговая', 'Coast village'],
};

export interface MapV2 {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
}

/**
 * WQ4 A7 — "Show on map" from any panel (e.g. the quest log) without holding the map instance:
 *   window.dispatchEvent(new CustomEvent(MAP_SHOW_EVENT, { detail: { x, z, label?, icon? } }))
 * opens the map with that pin (pulsing ring + label) until the map is closed (v2 map, or the v1 map since S-fef2336).
 */
export const MAP_SHOW_EVENT = 'tf:map-show';
export interface MapShowDetail {
  x: number;
  z: number;
  label?: string;
  icon?: string;
}

export interface MapV2Opts {
  /** T-36 A4: the host (adult, offline) may switch between the family v1 world and the v2 world (separate saves). */
  canSwitchWorld?: () => boolean;
  /** Reload into a world version (default: `?world=<v>`; the autosave flushes on pagehide). */
  goWorld?: (v: 1 | 2) => void;
  /** W71 (S-c881f59): the toddler profile plays — the map shows «🎁 n / N» instead of the word «Finds». */
  toddler?: () => boolean;
}

export function createMapV2(root: HTMLElement, getGame: () => Game, opts: MapV2Opts = {}): MapV2 {
  const canSwitch = opts.canSwitchWorld ?? (() => false);
  wayView.toddler = opts.toddler ?? (() => false); // MAP-REAL-39: the minimap readout shows no text to a toddler
  const goWorld =
    opts.goWorld ??
    ((v: 1 | 2) => {
      const q = new URLSearchParams(location.search);
      q.set('world', String(v));
      q.delete('new');
      location.search = q.toString();
    });
  const layer = document.createElement('div');
  layer.id = 'mapV2';
  layer.hidden = true;
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '850',
    pointerEvents: 'auto', // #ui-root is pointer-events:none
    background: 'rgba(20,16,10,.72)',
    display: 'none', // toggled in open/close (an inline display would override the hidden attribute)
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  const frame = document.createElement('div');
  Object.assign(frame.style, {
    position: 'relative',
    background: '#efe3c4',
    border: '3px solid #7a5a32',
    borderRadius: '12px',
    boxShadow: '0 6px 24px rgba(0,0,0,.5)',
    padding: '6px',
  } satisfies Partial<CSSStyleDeclaration>);
  const canvas = document.createElement('canvas');
  canvas.id = 'mapV2Canvas';
  canvas.style.display = 'block';
  const title = document.createElement('div');
  Object.assign(title.style, {
    position: 'absolute',
    left: '14px',
    top: '10px',
    font: '700 15px system-ui',
    color: '#4a3418',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  const close = document.createElement('button');
  close.type = 'button';
  close.id = 'mapV2Close';
  close.textContent = '✕';
  Object.assign(close.style, {
    position: 'absolute',
    right: '6px',
    top: '6px',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    border: '2px solid #7a5a32',
    background: '#f6ecd2',
    font: '700 18px system-ui',
    color: '#4a3418',
  } satisfies Partial<CSSStyleDeclaration>);
  // W39: zoom 2× round you (both maps). The canvas scales inside a clip box; taps still map through its on-screen rect.
  const clip = document.createElement('div');
  clip.id = 'mapV2Clip';
  Object.assign(clip.style, { overflow: 'hidden', borderRadius: '6px' } satisfies Partial<CSSStyleDeclaration>);
  clip.append(canvas);
  let zoom = 1;
  /** MAP-REAL-14: v2 worlds zoom 1 → 2 → 4 (close-up window); the v1 family map 1 → 2. */
  const maxZoom = (): number => 8; // MAP-REAL-17: the family (v1) map gets the close-up too; MAP-REAL-19: + the ×8 «home» step
  /** MAP-REAL-19: the ×8 step is a quarter of the ×4 window (~62 m round you): the family's pieces at a readable size. */
  const closeDiv = (): number => (zoom >= 8 ? 4 : 1);
  /** MAP-REAL-14: the ×4 close-up window round you (world metres), recentred in steps of half its half-size. */
  let closeView: MapView | null = null;
  /** MAP-REAL-17: the family map's close-up: the same ~250 m square round you (half the framed view), in the ±800 m play square. */
  function closeViewV1(g: Game): MapView {
    const half = 125 / closeDiv(); // MAP-REAL-19
    if (closePan && closePan.half === half) return (closeView = closePan);
    const p = g.state.player.position;
    const step = half / 2;
    const lim = 800 - half;
    const cx = Math.max(-lim, Math.min(lim, Math.round(p.x / step) * step));
    const cz = Math.max(-lim, Math.min(lim, Math.round(p.z / step) * step));
    if (!closeView || closeView.cx !== cx || closeView.cz !== cz || closeView.half !== half) closeView = { cx, cz, half };
    return closeView;
  }
  /** MAP-REAL-15: where an adult slid the close-up to (null = it follows you). */
  let closePan: MapView | null = null;
  function closeViewFor(w: World2Model): MapView {
    const b = w.bounds;
    const half = Math.max(b.maxX, -b.minX, b.maxZ, -b.minZ) / 8 / closeDiv(); // MAP-REAL-15 (-19: ÷4 more on the ×8 step): ~250 m square (houses ~8 px), was / 4
    if (closePan && closePan.half === half) return (closeView = closePan); // MAP-REAL-15: the family slid the close-up
    const p = getGame().state.player.position;
    const step = half / 2;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const cx = clamp(Math.round(p.x / step) * step, b.minX + half, b.maxX - half);
    const cz = clamp(Math.round(p.z / step) * step, b.minZ + half, b.maxZ - half);
    if (!closeView || closeView.cx !== cx || closeView.cz !== cz || closeView.half !== half) closeView = { cx, cz, half };
    return closeView;
  }
  const zoomBtn = document.createElement('button');
  zoomBtn.type = 'button';
  zoomBtn.id = 'mapZoom';
  zoomBtn.style.cssText = close.style.cssText;
  zoomBtn.style.right = '56px';
  zoomBtn.style.width = '58px';
  zoomBtn.style.whiteSpace = 'nowrap';
  zoomBtn.style.padding = '0';
  zoomBtn.style.font = '700 16px system-ui';
  // MAP-REAL-16: «⌖ back to me» on a slid close-up
  const meBtn = document.createElement('button');
  meBtn.type = 'button';
  meBtn.id = 'mapMe';
  meBtn.style.cssText = close.style.cssText;
  Object.assign(meBtn.style, { right: '120px', width: 'auto', padding: '0 12px', font: '700 14px system-ui', whiteSpace: 'nowrap', display: 'none' } satisfies Partial<CSSStyleDeclaration>);
  const syncMeBtn = (): void => {
    meBtn.textContent = L('⌖ Ко мне', '⌖ Back to me');
    meBtn.style.display = zoom >= 4 && closePan ? '' : 'none';
  };
  const syncZoomBtn = () => {
    syncMeBtn();
    const most = zoom >= maxZoom(); // MAP-REAL-14: v2 has a third step (×4 close-up)
    zoomBtn.textContent = most ? '🔍−' : '🔍+';
    zoomBtn.setAttribute('aria-label', most ? L('Уменьшить', 'Zoom out') : L('Приблизить', 'Zoom in'));
    canvas.dataset.zoom = String(zoom);
    if (zoom !== 2) canvas.style.transform = ''; // ×4 is drawn at true scale, not CSS-scaled
  };
  syncZoomBtn();
  /** W39: keep the zoom centred on you (called where "You" is drawn, in CSS px of the canvas). */
  function zoomAt(px: number, py: number): void {
    if (zoom !== 2) return; // MAP-REAL-14: the ×4 close-up is already centred on you
    canvas.style.transformOrigin = `${px.toFixed(1)}px ${py.toFixed(1)}px`;
    canvas.style.transform = `scale(${zoom})`;
  }
  // v2 map: "back to the family world" (host only)
  const toV1 = document.createElement('button');
  toV1.type = 'button';
  toV1.id = 'mapV2ToV1';
  Object.assign(toV1.style, {
    position: 'absolute',
    left: '10px',
    bottom: '10px',
    minHeight: '40px',
    padding: '6px 12px',
    borderRadius: '10px',
    border: '2px solid #7a5a32',
    background: '#f6ecd2',
    font: '600 13px system-ui',
    color: '#4a3418',
  } satisfies Partial<CSSStyleDeclaration>);
  // W31 (S-e5464e6): the v1 map (adult host) — "the big world v2" opens the switch card from the map
  const toV2 = document.createElement('button');
  toV2.type = 'button';
  toV2.id = 'mapV1ToV2';
  toV2.style.cssText = toV1.style.cssText;
  let cardMode = false;
  // v1: a card that offers the new v2 world (host only); the family world stays as it is
  const goBtn = document.createElement('button'); // W27: child mode — walk to the quest goal
  goBtn.type = 'button';
  goBtn.id = 'mapGoGoal';
  goBtn.style.display = 'none';
  Object.assign(goBtn.style, {
    position: 'absolute',
    right: '10px',
    bottom: '10px',
    minHeight: '48px',
    padding: '8px 16px',
    borderRadius: '12px',
    border: '2px solid #2f6a2a',
    background: '#5f9c4e',
    font: '800 16px system-ui',
    color: '#fff',
    boxShadow: '0 2px 6px rgba(0,0,0,.35)',
  } satisfies Partial<CSSStyleDeclaration>);
  // S-f1ed640: child map — «🐴 Call my horse» within call range (callHorse), «🐴 To my horse» (walk) beyond it
  const horseBtn = goBtn.cloneNode() as HTMLButtonElement;
  horseBtn.id = 'mapHorse';
  Object.assign(horseBtn.style, { right: 'auto', left: '10px', border: '2px solid #6b4423', background: '#9a6a3c' } satisfies Partial<CSSStyleDeclaration>);
  // W64 (S-7ee2a24): child map — «🏊 Go swimming» walks to the diving stone at the swimming hole (above the goal button)
  const swimBtn = goBtn.cloneNode() as HTMLButtonElement;
  swimBtn.id = 'mapGoSwim';
  Object.assign(swimBtn.style, { border: '2px solid #1f5f8a', background: '#3d8cc4' } satisfies Partial<CSSStyleDeclaration>);
  const card = document.createElement('div');
  card.id = 'mapV2Switch';
  Object.assign(card.style, {
    width: 'min(420px, 86vw)',
    padding: '18px 18px 14px',
    font: '15px/1.4 system-ui',
    color: '#3d2a14',
  } satisfies Partial<CSSStyleDeclaration>);
  // G132: Florida season chip on the open world map (ITEMS I9)
  const seasonChip = document.createElement('div');
  seasonChip.id = 'mapV2Season';
  seasonChip.hidden = true;
  // G215: calendar liveops chip (harvest / lantern / storm)
  const liveopsChip = document.createElement('div');
  liveopsChip.id = 'mapV2Liveops';
  liveopsChip.hidden = true;
  frame.append(clip, title, seasonChip, liveopsChip, close, zoomBtn, meBtn, toV1, toV2, goBtn, horseBtn, swimBtn, card); // W39: canvas inside its zoom clip
  layer.append(frame);
  root.append(layer);

  let timer = 0;
  let model: World2Model | null = null;
  let modelKey = '';
  let doors: { id: string; x: number; z: number }[] = [];

  let lakeR = 90;
  let waterLevel = 0; // MAP-REAL: still water level of this world (relief water + tint zero)
  const getModel = (g: Game): World2Model | null => {
    const key = `${g.state.seed}|${g.state.mapId}`;
    if (key !== modelKey) {
      modelKey = key;
      const c = createHeightContext(g.state.seed, g.state.mapId, 2);
      model = c.world2 ?? null;
      lakeR = c.lakeRadius;
      waterLevel = c.waterLevel;
      // G133: real W8 door circles (not the authored entrance anchors)
      doors = world2Spaces(g.state.seed, g.state.mapId).dungeons.map((d) => ({ id: d.id, x: d.door.x, z: d.door.z }));
    }
    return model;
  };

  // Static layer (ground, regions, water, trails, names, villages, found places) is drawn once per
  // size / language / discovery change into an offscreen canvas; a frame only blits it and adds the live marks.
  const base = document.createElement('canvas');
  let baseKey = '';

  function geometry(w: World2Model) {
    const dpr = Math.min(2, window.devicePixelRatio || 1) * (zoom === 2 ? 2 : 1); // W40: zoomed = drawn at 2× resolution (crisp text); MAP-REAL-14: ×4 is a true-scale window
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    if (zoom >= 4) {
      const v = closeViewFor(w);
      const kc = side / (2 * v.half);
      return { dpr, side, k: kc, X: (x: number) => (x - v.cx + v.half) * kc, Z: (z: number) => (z - v.cz + v.half) * kc };
    }
    const b = w.bounds;
    const half = Math.max(b.maxX, -b.minX, b.maxZ, -b.minZ);
    const k = side / (2 * half);
    return { dpr, side, k, X: (x: number) => (x + half) * k, Z: (z: number) => (z + half) * k };
  }

  // T33e: one terrain context per world for the find survey (regionFinds caches on it)
  let findCtxKey = '';
  let findCtxVal: ReturnType<typeof createHeightContext> | null = null;
  function findCtx(g: Game): ReturnType<typeof createHeightContext> {
    const k = `${g.state.seed}|${g.state.mapId}`;
    if (!findCtxVal || k !== findCtxKey) {
      findCtxVal = createHeightContext(g.state.seed, g.state.mapId, 2);
      findCtxKey = k;
    }
    return findCtxVal;
  }
  /** W52 (S-1f24c6b): the screen box a centred, middle-baseline label covers (px). */
  function textBox(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): MapBox {
    const w = ctx.measureText(text).width / 2 + 2;
    const h = Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? 12) / 2 + 1;
    return { x0: x - w, y0: y - h, x1: x + w, y1: y + h };
  }
  /** W52: the camp and village names and marks drawn by drawStatic — «You» keeps off them. */
  let v2Boxes: MapBox[] = [];
  /** W68 (S-c05744c): this frame's labels so far — the static names of the map being drawn (v2 or v1), then the goal,
   *  ferry and pin labels as each is placed; doors and «You» keep off all of them. */
  let frameAvoid: MapBox[] = [];
  /** W65 (S-4121246): the 🏊 mark + its name on the map canvas (side px), or null. */
  let poolBox: MapBox | null = null;
  /** S-abd6077: the kid map's shortened village names (drawn on the cached base), so a tap can show the full one. */
  /** W77: the 💧 springs of the cached base (only the toddler 🐴 keeps off them). */
  let springBoxes: MapBox[] = [];
  /** W74: region-name boxes of the cached base (the toddler 🐴 keeps off them). */
  let v2RegionBoxes: MapBox[] = [];
  let shortVillageHits: { id: string; full: string; x: number; y: number; font: string; align: CanvasTextAlign; box: MapBox }[] = [];
  /** MAP-REAL: this world's relief canvas, or null while it is built in the background (then the base redraws). */
  function reliefFor(g: Game, w: World2Model): HTMLCanvasElement | null {
    const lake = { x: g.state.lake.x, z: g.state.lake.z, r: lakeR };
    const c = reliefCanvas(modelKey, w, waterLevel, lake, REGION_FILL, woodsFor(g, w, RES)); // MAP-REAL-5 woods
    if (!c) {
      onReliefReady(resetBase);
      return null;
    }
    // MAP-REAL-7: zoomed in (🔍+), a 512² relief is built after the 256² one and swapped in when ready
    if (zoom >= 4 && closeView) { // MAP-REAL-14: the close-up window gets its own sharp relief
      const cv = reliefCanvasWindow(modelKey, w, closeView, waterLevel, lake, REGION_FILL, woodsFor(g, w, RES, (2 * closeView.half) / RES));
      if (cv) return cv;
      onReliefReady(resetBase);
      return c; // the 256² world relief meanwhile (asking for the 512² one here would cancel this build)
    }
    if (zoom > 1) {
      const hi = reliefCanvas(modelKey, w, waterLevel, lake, REGION_FILL, woodsFor(g, w, RES_ZOOM), RES_ZOOM);
      if (hi) return hi;
      onReliefReady(resetBase);
    }
    return c;
  }
  const resetBase = (): void => {
    baseKey = '';
  };
  /** MAP-REAL-5: tree cover per map pixel, by the same rule as the 3D forest (camp grove core and villages clear). */
  let woodsCtx: { key: string; c: ReturnType<typeof treeCtx> } | null = null;
  function woodsFor(g: Game, w: World2Model, res: number, mPerPx?: number): (x: number, z: number) => number {
    if (woodsCtx?.key !== modelKey) {
      const vs = g.state.villages.map((v) => ({ center: v.center, radius: v.radius }));
      woodsCtx = { key: modelKey, c: treeCtx(g.state.seed, findCtx(g), vs) };
    }
    const wc = woodsCtx.c;
    const cell = (mPerPx ?? (w.bounds.maxX - w.bounds.minX) / res) * 2; // 2 × 2 relief pixels per sample (MAP-REAL-14: a window's own scale)
    return coarseWoods((x, z) => woodsCoverAt(wc, x, z), cell);
  }
  /** W102 QA: the crumb dots drawn (count + first / last screen px). */
  const crumbsQa = (pts: [number, number][]): void => {
    canvas.dataset.crumbs = String(pts.length);
    canvas.dataset.crumbsAll = String(crumbTrail.crumbs.length); // W130: the crumbs recorded (the dots drawn are spaced on screen)
    canvas.dataset.crumbPts = pts.length ? `${pts[0]!.join(',')};${pts[pts.length - 1]!.join(',')}` : '';
  };
  // W101 (S-2b31e8d) + W102: breadcrumbs of the way walked since leaving camp, for the v1 and v2 maps (recorded with the map shut too)
  window.setInterval(() => {
    const st = getGame()?.state;
    if (!st || !st.camp) return;
    recordCrumb(crumbTrail, `${st.worldV ?? 1}|${st.seed}|${st.mapId}`, st.player.position.x, st.player.position.z, st.camp); // W102: v2 too
  }, 500);
  // MAP-REAL: build the relief in the background once a v2 world is running, so the first map open already has it
  let v1Prewarm = '';
  window.setInterval(() => {
    const g = getGame();
    if (!g?.state) return;
    if (g.state.worldV !== 2) {
      // MAP-REAL-2: the v1 family map's relief, once per world / village set (the view frames them)
      const k = `${g.state.seed}|${g.state.mapId}|${g.state.villages.map((v) => v.id).join()}`;
      if (k === v1Prewarm) return;
      if (reliefV1(g, kidV1View(g))) v1Prewarm = k;
      return;
    }
    const w = getModel(g);
    if (w) reliefFor(g, w);
  }, 3000);
  function drawStatic(g: Game, w: World2Model, geo: ReturnType<typeof geometry>, found: Set<string>): void {
    const { dpr, side, k, X, Z } = geo;
    base.width = base.height = Math.round(side * dpr);
    const ctx = base.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#e9dcb8';
    ctx.fillRect(0, 0, side, side);
    // MAP-REAL: the shaded relief of the real terrain under everything (regions become a light wash on it)
    const relief = reliefFor(g, w);
    canvas.dataset.relief = relief ? '1' : '0';
    canvas.dataset.reliefRes = relief ? String(relief.width) : '0'; // MAP-REAL-7: 512 when zoomed and ready
    canvas.dataset.reliefWin = relief?.dataset.win ? '1' : '0'; // MAP-REAL-14: the close-up's own relief
    if (relief) {
      const b = w.bounds;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const rb = relief.dataset.win ? JSON.parse(relief.dataset.win) as typeof b : b; // MAP-REAL-14: a window relief covers its own square
      ctx.drawImage(relief, X(rb.minX), Z(rb.minZ), X(rb.maxX) - X(rb.minX), Z(rb.maxZ) - Z(rb.minZ));
    }
    for (const r of regionList()) {
      ctx.beginPath();
      r.polygon.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))));
      ctx.closePath();
      ctx.fillStyle = REGION_FILL[r.id] ?? '#d8cfa8';
      ctx.globalAlpha = relief ? 0.16 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(90,70,40,.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    mapFieldsStats.drawn = drawFarm(ctx, farmFor(g.state.seed, g.state.mapId, g.state.worldV), X, Z, k); // MAP-REAL-11: Meadow fields + mill
    const lm = placesFor(g.state); // MAP-REAL-12: GFX-PLACES / lighthouse / mangroves
    drawMangroves(ctx, lm.mangroves, X, Z, k);
    mapHomesStats.drawn = drawHomes(ctx, homesFor(g.state), X, Z, k); // MAP-REAL-13: village gardens, orchards, walls
    const st = g.state;
    ctx.fillStyle = '#6fa8c8';
    ctx.beginPath();
    ctx.arc(X(st.lake.x), Z(st.lake.z), Math.max(3, lakeR * k), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6fa8c8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of w.rivers) {
      ctx.lineWidth = Math.max(1.5, r.width * k * 1.6);
      ctx.beginPath();
      r.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
      ctx.stroke();
    }
    const carts = g.state.worldV === 2 ? cartRoadKeys(g.state.villages) : new Set<string>(); // MAP-REAL-31: the stretches village carts drive
    let cartN = 0;
    let puddleN = 0;
    const wetNow = g.state.worldV === 2 ? wetLevel(roadWet.w) : 0;
    for (const r of w.roads) {
      if (carts.has(r.id) && !r.gate && r.surface !== 'boardwalk' && r.surface !== 'stone_steps') {
        // a beaten cart road: a broad worn band with two darker wheel ruts along its edges
        const mud = mudColours(wetNow); // MAP-REAL-32: rain turns the cart roads to mud
        ctx.lineCap = 'round';
        ctx.strokeStyle = mud.band;
        ctx.lineWidth = Math.max(4, 3.4 * k);
        ctx.beginPath();
        r.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
        ctx.stroke();
        ctx.strokeStyle = mud.top;
        ctx.lineWidth = Math.max(2, 3.4 * k * 0.55);
        ctx.stroke();
        const glints = puddleSpots(r.pts.map((p) => ({ x: X(p.x), y: Z(p.z) })), wetNow, Math.max(14, 9 * k));
        if (glints.length) {
          ctx.fillStyle = 'rgba(196,224,240,.9)';
          for (const q of glints) ctx.fillRect(q.x - 1, q.y - 0.7, Math.max(2, 0.9 * k), Math.max(1.4, 0.5 * k));
          puddleN += glints.length;
        }
        cartN++;
        continue;
      }
      ctx.strokeStyle = ROAD_COLOR[r.surface] ?? '#9b7448';
      ctx.lineWidth = r.surface === 'bridge_or_ferry' ? 2.5 : 2;
      if (r.gate) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      r.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    bridgeList = w.bridges as readonly MapBridge[]; // MAP-REAL-29: the decks the 3D world lays, at their true size up close
    noteBridges(bridgeList);
    bridgeHits = zoom >= 4 ? drawBridges(ctx, bridgeList, X, Z, k, side) : [];
    canvas.dataset.bridges = String(bridgeHits.length);
    canvas.dataset.cartRoads = String(cartN);
    canvas.dataset.roadWet = `${wetNow},${puddleN}`; // MAP-REAL-32
    drawScaleBar(ctx, side, k, !!g.state.childMode); // MAP-REAL-5 (+6: above a child's goal button)
    mapLegend.shown = false;
    if (relief && !opts.toddler?.()) drawMapLegend(ctx, side, mapFieldsStats.drawn > 0, { light: !!lm.light, mangroves: lm.mangroves.length > 0, gardens: mapHomesStats.drawn > 0, cartRoads: cartN > 0 }); // MAP-REAL-7 (a toddler cannot read it; +11 fields)
    // region names from data/world-map.json
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 600 ${Math.round(side / 36)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(70,50,25,.55)';
    const regionBoxes: MapBox[] = []; // W67: the counters do not move onto a region name either
    v2RegionBoxes = regionBoxes; // W74
    for (const r of regionList()) {
      const n = r.name ?? { ru: REGION_NAME[r.id]?.[0] ?? r.id, en: REGION_NAME[r.id]?.[1] ?? r.id };
      if (canvas.dataset.relief === '1') {
        // MAP-REAL: a soft paper halo keeps the italic region name readable on the shaded relief
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(246,238,214,.7)';
        ctx.strokeText(L(n.ru, n.en), X(r.centre[0]), Z(r.centre[1]) - side / 40);
      }
      ctx.fillText(L(n.ru, n.en), X(r.centre[0]), Z(r.centre[1]) - side / 40);
      regionBoxes.push(textBox(ctx, L(n.ru, n.en), X(r.centre[0]), Z(r.centre[1]) - side / 40));
    }
    // T33e: region finds — "Finds n / N" under each region name, a ribbon diamond on every claimed one (unclaimed stay a surprise)
    const fc = findCtx(g);
    const per = findsByRegion(g.state, fc);
    const tod = !!opts.toddler?.(); // W71 (S-c881f59): a toddler cannot read yet; W72 (S-87475a2): 🎉 for a whole region
    // W67 (S-ed7de5e): the counters are drawn after the village / camp / pool names (below), placed clear of them
    const findLabels: { id: string; tx: string; x: number; y: number; done: boolean; found: number }[] = [];
    for (const r of regionList()) {
      const c = per[r.id];
      if (!c) continue;
      const tx = tod ? `${c.found >= c.total ? '🎉' : '🎁'} ${c.found} / ${c.total}` : L(`Находки ${c.found} / ${c.total}`, `Finds ${c.found} / ${c.total}`); // W71
      const y = Z(r.centre[1]) - side / 40 - side / 34; // above the region name (the village icon sits below it)
      findLabels.push({ id: r.id, tx, x: X(r.centre[0]), y, done: c.found >= c.total, found: c.found });
    }
    for (const f of findsClaimed(g.state, fc)) {
      const x = X(f.x);
      const z = Z(f.z);
      ctx.fillStyle = '#e07b2a';
      ctx.strokeStyle = '#f6ecd2';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, z - 4.5);
      ctx.lineTo(x + 3.5, z);
      ctx.lineTo(x, z + 4.5);
      ctx.lineTo(x - 3.5, z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    let ft = 0;
    let ff = 0;
    for (const c of Object.values(per)) {
      ft += c.total;
      ff += c.found;
    }
    canvas.dataset.finds = ft ? `${ff}/${ft}` : '';
    // places: only those the family has found (fog of war, `discovered` = poi:<id>)
    let glyphs = 0;
    for (const p of w.poi) {
      if (!found.has(p.id)) continue;
      const sp = lm.spots.find((q) => q.id === p.id); // MAP-REAL-12: the landmark's own sign at its 3D spot
      if (sp) { drawGlyph(ctx, GLYPH[sp.art], X(sp.x), Z(sp.z), glyphR(side), sp.yaw); glyphs++; continue; }
      ctx.fillStyle = '#6b4a24';
      ctx.strokeStyle = '#f6ecd2';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(X(p.x), Z(p.z), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    mapPlacesStats.glyphs = glyphs;
    if (lm.light) drawLighthouse(ctx, X(lm.light.x), Z(lm.light.z), lightR(side)); // MAP-REAL-12: seen from the whole coast
    // WQ4 A6: places a traveller told you about, not found yet — a '?' (discovered = rumour:<id>)
    const heard = new Set((st.discovered ?? []).filter((d) => d.startsWith('rumour:')).map((d) => d.slice(7)));
    ctx.font = `800 ${Math.round(side / 24)}px system-ui`;
    for (const p of w.poi) {
      if (!heard.has(p.id) || found.has(p.id)) continue;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f6ecd2';
      ctx.strokeText('?', X(p.x), Z(p.z) + side / 90);
      ctx.fillStyle = '#8a3b12';
      ctx.fillText('?', X(p.x), Z(p.z) + side / 90);
    }
    ctx.font = `600 ${Math.round(side / 48)}px system-ui`;
    const boxes: MapBox[] = []; // W52
    // W57 (S-e21ffd9): the one river swim pool (W56) — a 🏊 on a small blue disc, named, so the family can find it
    if (w.pool) {
      const x = X(w.pool.x);
      const z = Z(w.pool.z);
      const r = Math.max(7, side / 60);
      ctx.fillStyle = 'rgba(255,248,225,.95)';
      ctx.strokeStyle = '#2f7fb8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const fpx = Math.round(r * 1.25);
      ctx.font = `${fpx}px system-ui`;
      ctx.fillText('🏊', x, z + 1);
      ctx.font = `600 ${Math.round(side / 48)}px system-ui`;
      ctx.fillStyle = '#1f5a86';
      // W70 (S-2e0e132): gentle worlds (Family / Classic) keep the pool warm (W60) — the map says so
      const warm = !(g.state.parental?.hardcoreUnlocked && !g.state.familyMode);
      const nm = warm ? L('Тёплый омут', 'Warm swimming hole') : L('Омут для купания', 'Swimming hole');
      canvas.dataset.poolWarm = warm ? '1' : '';
      ctx.fillText(nm, x, z + r + 9);
      const nb = textBox(ctx, nm, x, z + r + 9);
      boxes.push({ x0: x - r, y0: z - r, x1: x + r, y1: z + r }, nb);
      poolBox = { x0: Math.min(x - r, nb.x0), y0: z - r, x1: Math.max(x + r, nb.x1), y1: nb.y1 }; // W65: the swim button keeps off it
      // W72 (S-a78f4e5): the toddler cannot read «warm» — a small 🔥 by the pool says it
      canvas.dataset.poolFire = tod && warm ? '1' : '';
      if (tod && warm) {
        // right, left, then above the ring: the first side clear of the dungeon arches (drawn on top later) and labels
        const hw = fpx * 0.45;
        const arches = doors.map((d) => ({ x0: X(d.x) - 7, y0: Z(d.z) - 7, x1: X(d.x) + 7, y1: Z(d.z) + 7 }));
        const sides = [[x + r + hw, z - r * 0.45], [x - r - hw, z - r * 0.45], [x, z - r - hw]] as const;
        const [fx, fz] = sides.find(([sx, sz]) => !labelHits(sx, sz, hw * 2, hw * 2, [...arches, ...boxes])) ?? sides[0];
        ctx.font = `${Math.round(fpx * 0.85)}px system-ui`;
        ctx.fillText('🔥', fx, fz);
        const fb = { x0: fx - hw, y0: fz - hw, x1: fx + hw, y1: fz + hw };
        boxes.push(fb);
        poolBox = { x0: Math.min(poolBox.x0, fb.x0), y0: Math.min(poolBox.y0, fb.y0), x1: Math.max(poolBox.x1, fb.x1), y1: poolBox.y1 };
        canvas.dataset.poolFire = `1:${Math.round(fx - x)},${Math.round(fz - z)}`;
        ctx.font = `600 ${Math.round(side / 48)}px system-ui`;
      }
      canvas.dataset.pool = `${Math.round(w.pool.x)},${Math.round(w.pool.z)}`;
    } else {
      canvas.dataset.pool = '';
      poolBox = null;
    }
    const shortVillages: string[] = []; // W72
    shortVillageHits = [];
    const planDrop = (id: string, PZ: (z: number) => number, z0: number): number => { // MAP-REAL-16
      const vs = st.villages.find((q) => q.id === id);
      let d = 14;
      for (const b of vs?.buildings ?? []) d = Math.max(d, PZ(b.z) - z0 + 3.5 * k + 9); // below the lowest roof
      return Math.min(d, 60);
    };
    buildHits = zoom >= 4 ? drawPlayerBuilds(ctx, st.builds ?? [], X, Z, k, side) : []; // MAP-REAL-18: the family's camp and houses, piece by piece
    const plan = zoom >= 4 ? drawBuildings(ctx, st.villages.flatMap((v) => v.buildings), X, Z, k) : 0; // MAP-REAL-15: the close-up shows the real houses
    for (const v of w.villages) {
      const x = X(v.x);
      const z = Z(v.z);
      const q = plan ? 0 : zoom === 2 && mapHomesStats.drawn ? 0.6 : 1; // MAP-REAL-13: zoomed in, a smaller house so its gardens show round it (-15: none over a plan)
      ctx.fillStyle = '#a2552e';
      ctx.beginPath();
      ctx.moveTo(x - 6 * q, z + q);
      ctx.lineTo(x, z - 6 * q);
      ctx.lineTo(x + 6 * q, z + q);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f1e2c0';
      ctx.fillRect(x - 4 * q, z + q, 8 * q, 5 * q);
      ctx.strokeStyle = '#6b3a1e';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 4 * q, z + q, 8 * q, 5 * q);
      const n = VILLAGE_NAME[v.id];
      const ly = z + (plan ? planDrop(v.id, Z, z) : 14); // MAP-REAL-16: on the close-up the name sits below the houses
      ctx.fillStyle = '#3d2a14';
      let vl = n ? L(n[0], n[1]) : v.id;
      // W72 (S-1ef1cc7): on the kid map a village name that covers a region name, a dungeon arch, the pool or another
      // village (or runs off the edge) drops the word «village» — same spot, narrower, so never worse
      if (st.childMode) {
        const fb = textBox(ctx, vl, x, ly);
        const fw = fb.x1 - fb.x0;
        const crowd = [...boxes, ...regionBoxes, ...doors.map((d) => ({ x0: X(d.x) - 6, y0: Z(d.z) - 6, x1: X(d.x) + 6, y1: Z(d.z) + 6 }))];
        const sv = shortVillage(vl);
        if (sv !== vl && (labelHits(x, ly, fw, fb.y1 - fb.y0, crowd) || fb.x0 < 1 || fb.x1 > side - 1)) {
          shortVillageHits.push({ id: v.id, full: vl, x, y: ly, font: ctx.font, align: ctx.textAlign, box: textBox(ctx, sv, x, ly) });
          vl = sv;
          shortVillages.push(v.id);
        }
      }
      ctx.fillText(vl, x, ly);
      boxes.push({ x0: x - 7, y0: z - 7, x1: x + 7, y1: z + 7 }, textBox(ctx, vl, x, ly)); // W52
    }
    canvas.dataset.villageShort = shortVillages.join(','); // W72 QA
    ctx.fillStyle = '#e07b2a';
    star(ctx, X(st.camp.x), Z(st.camp.z), 7);
    ctx.fillStyle = '#3d2a14';
    ctx.fillText(L('Лагерь', 'Camp'), X(st.camp.x), Z(st.camp.z) + 14);
    boxes.push(textBox(ctx, L('Лагерь', 'Camp'), X(st.camp.x), Z(st.camp.z) + 14)); // W52 (the star itself is where «You» starts)
    // W67 (S-ed7de5e, S-fecb9e8): «Finds n / N» keeps its spot above the region name unless it would cover a village /
    // camp / pool name (or another counter); then the W34 tries move it. Doors, ferry labels and «You» avoid it in turn.
    ctx.font = `700 ${Math.round(side / 52)}px system-ui`;
    const placed: string[] = [];
    popLabels = []; // W76
    for (const f of findLabels) {
      const b = textBox(ctx, f.tx, 0, 0);
      const at = placeLabelAt(f.x, f.y, b.x1 - b.x0, b.y1 - b.y0, [...boxes, ...regionBoxes], Math.round((b.y1 - b.y0) * 1.1));
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(246,236,210,.9)';
      ctx.strokeText(f.tx, at.x, at.y);
      ctx.fillStyle = f.done ? '#2f6b2a' : '#8a4a12';
      ctx.fillText(f.tx, at.x, at.y);
      boxes.push(textBox(ctx, f.tx, at.x, at.y));
      if (tod && f.done) popLabels.push({ key: `${st.seed}:${f.id}`, tx: f.tx, x: at.x, y: at.y, font: ctx.font, color: '#2f6b2a' }); // W76
      // W80 (S-676a314): a reader's «Finds n / N» pops once when n rose since the last look (the count is in the key)
      else if (!tod && st.childMode && f.found > 0) popLabels.push({ key: `${st.seed}:${f.id}:${f.found}`, tx: f.tx, x: at.x, y: at.y, font: ctx.font, color: f.done ? '#2f6b2a' : '#8a4a12' });
      placed.push(`${Math.round(at.x - f.x)},${Math.round(at.y - f.y)}`);
    }
    canvas.dataset.findsMoved = placed.filter((p) => p !== '0,0').length.toString(); // W67 (e2e)
    canvas.dataset.findBoxes = JSON.stringify(boxes.slice(-findLabels.length).map((b) => [b.x0, b.y0, b.x1, b.y1].map(Math.round)));
    canvas.dataset.findTexts = findLabels.map((f) => f.tx).join(';'); // W71 QA
    // W77 (S-95cff9a): the roadside springs (WQ4 A2: 💧 Drink, thirst back up) as small 💧 discs, so a thirsty family
    // knows where to go; one that would cover a name or counter is left out (the names come first)
    const springs = roadsideSights(fc).filter((r) => r.kind === 'spring');
    const rr = Math.max(6, side / 70);
    let shown = 0;
    springBoxes = [];
    ctx.font = `${Math.round(rr * 1.3)}px system-ui`;
    for (const sp of springs) {
      const x = X(sp.x);
      const y = Z(sp.z);
      const b: MapBox = { x0: x - rr, y0: y - rr, x1: x + rr, y1: y + rr };
      if (x < rr || y < rr || x > side - rr || y > side - rr) continue;
      if ([...boxes, ...regionBoxes].some((o) => o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0)) continue;
      ctx.fillStyle = 'rgba(232,244,252,.95)';
      ctx.strokeStyle = '#4a90c2';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillText('💧', x, y + 1);
      springBoxes.push(b); // not in `boxes`: names drawn later win over a 💧 (no name gets shortened for it)
      shown++;
    }
    canvas.dataset.springs = `${shown}/${springs.length}`; // W77 QA
    v2Boxes = boxes;
  }

  /** W76 (S-9d9f295): the toddler's «🎉 n / n» pops (scale 1 → 1.3 → 1) once, the first time the map opens after that
   *  region is complete. Seen regions are kept per device (localStorage), keyed by the world seed. */
  let popLabels: { key: string; tx: string; x: number; y: number; font: string; color: string }[] = [];
  let popAsk = false;
  let pop: { labels: typeof popLabels; t0: number } | null = null;
  const POP_MS = 700;
  const POP_KEY = 'tf.map.regionPop';
  function popSeen(): Set<string> {
    try {
      const v = JSON.parse(localStorage.getItem(POP_KEY) ?? '[]');
      return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  }
  function drawRegionPop(ctx: CanvasRenderingContext2D): void {
    if (popAsk) {
      popAsk = false;
      const seen = popSeen();
      const fresh = popLabels.filter((l) => !seen.has(l.key));
      if (fresh.length) {
        for (const l of fresh) seen.add(l.key);
        try {
          localStorage.setItem(POP_KEY, JSON.stringify([...seen].slice(-200)));
        } catch {
          /* private mode: it may pop again next time */
        }
        pop = { labels: fresh, t0: performance.now() };
        canvas.dataset.regionPop = fresh.map((l) => l.key.split(':')[1]).join(','); // QA
        const step = (): void => {
          if (!pop || layer.hidden) return;
          draw();
          if (performance.now() - pop.t0 < POP_MS) requestAnimationFrame(step);
          else {
            pop = null;
            draw();
          }
        };
        requestAnimationFrame(step);
      }
    }
    if (!pop) return;
    const k = Math.min(1, (performance.now() - pop.t0) / POP_MS);
    const sc = 1 + 0.3 * Math.sin(Math.PI * k);
    canvas.dataset.regionPopScale = sc.toFixed(2); // QA
    for (const l of pop.labels) {
      ctx.save();
      ctx.font = l.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const b = textBox(ctx, l.tx, l.x, l.y);
      ctx.fillStyle = 'rgba(246,236,210,.95)'; // cover the still label, then draw it scaled about its centre
      ctx.fillRect(b.x0 - 3, b.y0 - 2, b.x1 - b.x0 + 6, b.y1 - b.y0 + 4);
      ctx.translate(l.x, l.y);
      ctx.scale(sc, sc);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(246,236,210,.9)';
      ctx.strokeText(l.tx, 0, 0);
      ctx.fillStyle = l.color;
      ctx.fillText(l.tx, 0, 0);
      ctx.restore();
    }
  }
  /** W73 (S-56477d6): this frame's shortened door names (tap → the full name) and the doors showing it until when. */
  let shortDoorHits: { id: string; box: MapBox }[] = [];
  const fullUntil = new Map<string, number>();
  let route: { pts: P2[]; gx: number; gz: number; px: number; pz: number } | null = null;
  let haulRoute: { pts: P2[]; gx: number; gz: number; px: number; pz: number } | null = null;
  function draw(): void {
    const t0 = performance.now();
    const g = getGame();
    if (g.state.worldV !== 2) {
      drawV1(g); // W23: the child's v1 map
      return;
    }
    const w = getModel(g);
    if (!w) return;
    const geo = geometry(w);
    const { dpr, side, X, Z, k } = geo; // k: MAP-REAL-11 mill keep-off box
    canvas.dataset.half = String(Math.max(w.bounds.maxX, -w.bounds.minX, w.bounds.maxZ, -w.bounds.minZ)); // W22 e2e: world square half size
    canvas.dataset.close = zoom >= 4 && closeView ? `${closeView.cx},${closeView.cz},${closeView.half}` : ''; // MAP-REAL-14 e2e
    canvas.dataset.cx = canvas.dataset.cz = '0';
    const st = g.state;
    const found = new Set((st.discovered ?? []).filter((d) => d.startsWith('poi:')).map((d) => d.slice(4)));
    const key = `${modelKey}|${side}|${dpr}|${getLocale()}|${found.size}|${(st.discovered ?? []).length}|${st.parental?.hardcoreUnlocked && !st.familyMode ? 1 : 0}|${st.childMode ? 1 : 0}|${opts.toddler?.() ? 1 : 0}|${homesKey(st)}|z${zoom}${zoom >= 4 ? `b${villageStateKey(st.villages.flatMap((v) => v.buildings))}` : ''}${zoom >= 4 && closeView ? `@${closeView.cx},${closeView.cz}` : ''}${zoom >= 4 ? `|pb${buildsKey(st.builds ?? [])}` : ''}|wet${st.worldV === 2 ? wetLevel(roadWet.w) : 0}`; // MAP-REAL-13: + village growth (homestead lots) // W70: the warm-pool name follows the mode; W71: kid short names + toddler 🎁 too // WQ4 A6: rumours redraw too
    if (key !== baseKey) {
      const s0 = performance.now();
      drawStatic(g, w, geo, found);
      baseKey = key;
      canvas.dataset.staticMs = (performance.now() - s0).toFixed(2);
    }
    canvas.dataset.found = String(found.size);
    canvas.dataset.heard = String((st.discovered ?? []).filter((d) => d.startsWith('rumour:') && !found.has(d.slice(7))).length); // WQ4 A6
    canvas.dataset.lang = getLocale();
    if (canvas.width !== base.width) {
      canvas.style.width = canvas.style.height = `${side}px`;
      canvas.width = canvas.height = base.width;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    title.textContent = st.childMode ? L('Карта мира — нажми, куда идти', 'World map — tap where to go') : L('Карта мира', 'World map'); // W22
    // G132 Florida season — same copy as the HUD chip under the minimap
    if (st.mapId === 'florida') {
      const wet = st.season === 'wet';
      seasonChip.hidden = false;
      seasonChip.classList.toggle('dry', !wet);
      seasonChip.dataset.season = wet ? 'wet' : 'dry';
      seasonChip.textContent = wet
        ? L('Сезон дождей — хороший урожай', 'Wet season — good harvest')
        : L('Сухой сезон — урожай слабее', 'Dry season — weaker harvest');
    } else {
      seasonChip.hidden = true;
      seasonChip.removeAttribute('data-season');
    }
    // G215: calendar liveops on the open map (same copy as minimap tf-liveops)
    {
      const bias = seasonalBias(Date.now(), st.mapId);
      const chip = seasonalLiveopsChip(bias);
      const loc = getLocale() === 'ru' ? 'ru' : 'en';
      canvas.dataset.liveops = chip?.sig ?? '';
      if (chip) {
        liveopsChip.hidden = false;
        liveopsChip.dataset.kind = chip.kind;
        liveopsChip.className = chip.kind;
        liveopsChip.textContent = liveopsChipText(chip, loc);
      } else {
        liveopsChip.hidden = true;
        liveopsChip.textContent = '';
        liveopsChip.removeAttribute('data-kind');
        liveopsChip.className = '';
      }
    }

    // quest goal: the same target the quest bar points to (site, village to enter, or the chapter village)
    const t = performance.now() / 1000;
    const goal = mainTarget(st)?.target;
    canvas.dataset.goal = goal ? `${Math.round(goal.x)},${Math.round(goal.z)}` : '';
    if (!goal) canvas.dataset.goalBox = ''; // W68
    // W4c: the way to the goal along trails and over bridges. MAP-REAL-37: the same planned line as the HUD minimap
    // (MAP-REAL-36 goalWay: one plan for both, re-planned only when you leave it by 20 m or the goal changes)
    const mePos = st.player.position;
    updateGoalWay(goalWay, mePos, goal, (a, b) => trailRoute(createHeightContext(st.seed, st.mapId, 2), a, b));
    route = goal && goalWay.pts ? { pts: goalWay.pts, gx: goal.x, gz: goal.z, px: goalWay.px, pz: goalWay.pz } : null;
    canvas.dataset.routeMs = (goalWay.ms ?? 0).toFixed(1);
    if (!goal) route = null;
    canvas.dataset.route = route ? String(route.pts.length) : '0';
    if (route) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,248,220,0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      route.pts.forEach((q, i) => (i ? ctx.lineTo(X(q.x), Z(q.z)) : ctx.moveTo(X(q.x), Z(q.z))));
      ctx.stroke();
      ctx.strokeStyle = '#d9a400';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
    if (st.childMode) cartWay.on = false; // MAP-REAL-34: the way back to our cart (an adult's tap on it), v2 trails + bridges
    updateCartWay(cartWay, mePos, st.cart, (a, b) => trailRoute(createHeightContext(st.seed, st.mapId, 2), a, b));
    canvas.dataset.cartWay = `${drawCartWay(ctx, cartWay.pts, X, Z)},${Math.round(cartWay.m)}`;
    crumbsQa(drawCrumbs(ctx, crumbTrail.crumbs, X, Z)); // W102: the way back to camp on the v2 map too (over the goal route, under the marks)
    frameAvoid = [...v2Boxes]; // W68
    { const fm = farmFor(g.state.seed, g.state.mapId, g.state.worldV).mill; if (fm) { const mr = Math.max(4, Math.min(7, k * 14)) + 2; frameAvoid.push({ x0: X(fm.x) - mr, y0: Z(fm.z) - mr, x1: X(fm.x) + mr, y1: Z(fm.z) + mr }); } } // MAP-REAL-11: marks keep off the mill symbol
    { const lh = placesFor(g.state).light; if (lh) { const r = lightR(side) * 1.4; frameAvoid.push({ x0: X(lh.x) - r, y0: Z(lh.z) - r * 1.3, x1: X(lh.x) + r, y1: Z(lh.z) + r }); } } // MAP-REAL-12: and off the lighthouse
    frameAvoid.push(...drawMapStraw(ctx, g, X, Z, side, [...frameAvoid, ...v2RegionBoxes, ...springBoxes], zoom >= 4 ? 0.65 : 1)); // S-fbcf548: 🎯 straw targets (MAP-REAL-16: smaller on the close-up)
    frameAvoid.push(...drawMapLairs(ctx, g, X, Z, side, [...frameAvoid, ...v2RegionBoxes, ...springBoxes])); // ==== COMBAT ==== MAP-LAIRS boss lairs
    drawRegionPop(ctx); // W76 (S-9d9f295)
    const goalTrip = route && !st.childMode ? `${minutesText(wayTime(wayAhead(route.pts, mePos), st.player.mounted ? RIDE_SPEED : WALK_SPEED, (hx, hz) => g.heightAt(hx, hz)), getLocale() === 'ru')} ${st.player.mounted ? '🐴' : '🚶'}` : undefined; // MAP-REAL-38: adults, at the pace you go now
    if (goal) drawGoal(ctx, goal, X, Z, side, t, route ? wayProgress(route.pts, mePos).left : undefined, goalTrip); // MAP-REAL-37: + metres by trail
    syncGoBtn(st, goal); // W27
    syncHorse(ctx, st, X, Z); // S-f1ed640
    syncSwim(st, w, side); // W64 (+ W65 placement)
    if (drinkAt) {
      // W80 (S-f36a67d): the 💧 the «Go drink» button walks to gets a breathing blue ring, so the child sees where
      const rr = Math.max(6, side / 70);
      const ph = 0.5 + 0.5 * Math.sin((performance.now() / 1000) * Math.PI * 1.5);
      ctx.save();
      ctx.strokeStyle = `rgba(31,95,138,${(0.6 + 0.4 * ph).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(X(drinkAt.x), Z(drinkAt.z), rr * (1.6 + 0.35 * ph), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    canvas.dataset.drinkRing = drinkAt ? `${Math.round(X(drinkAt.x))},${Math.round(Z(drinkAt.z))}` : ''; // W80 QA
    // WQ4 A7: a pin asked for by MAP_SHOW_EVENT ("Show on map")
    drawFerry(ctx, st, X, Z, side); // W38
    drawPin(ctx, X, Z, side, t);

    // G199/G204/G218: trade-pack haul destination + trail; ring accents near/ready
    const haul = packDestMapPoint(st);
    const haulGuide = packDestGuide(st);
    const haulPhase = haulGuide?.phase ?? '';
    const haulEnds = packHaulRouteEnds(st);
    canvas.dataset.haul = haul ? `${haul.to}|${Math.round(haul.x)},${Math.round(haul.z)}` : '';
    canvas.dataset.haulPhase = haulPhase;
    if (haulEnds && haulRouteNeedsRefresh(haulRoute, haulEnds)) {
      const r0 = performance.now();
      const pts = trailRoute(
        createHeightContext(st.seed, st.mapId, 2),
        haulEnds.from,
        haulEnds.to,
      );
      haulRoute = pts
        ? { pts, gx: haulEnds.to.x, gz: haulEnds.to.z, px: haulEnds.from.x, pz: haulEnds.from.z }
        : null;
      canvas.dataset.haulRouteMs = (performance.now() - r0).toFixed(1);
    }
    if (!haulEnds) haulRoute = null;
    canvas.dataset.haulRoute = haulRoute ? String(haulRoute.pts.length) : '0';
    if (haulRoute) {
      const nearish = haulPhase === 'near' || haulPhase === 'ready';
      ctx.save();
      ctx.setLineDash(nearish ? [4, 4] : [5, 6]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = nearish ? 'rgba(232, 184, 74, 0.95)' : 'rgba(243, 210, 122, 0.85)';
      ctx.lineWidth = nearish ? 5 : 4;
      ctx.beginPath();
      haulRoute.pts.forEach((q, i) => (i ? ctx.lineTo(X(q.x), Z(q.z)) : ctx.moveTo(X(q.x), Z(q.z))));
      ctx.stroke();
      ctx.strokeStyle = nearish ? '#c49028' : '#a87830';
      ctx.lineWidth = nearish ? 2.5 : 2;
      ctx.stroke();
      ctx.restore();
    }
    if (haul) {
      const x = X(haul.x);
      const z = Z(haul.z);
      const accent = packHaulMapAccent(haulGuide?.phase, t);
      ctx.strokeStyle = accent.stroke;
      ctx.lineWidth = accent.lineW;
      ctx.beginPath();
      ctx.arc(x, z, accent.r, 0, Math.PI * 2);
      ctx.stroke();
      if (haulPhase === 'ready') {
        ctx.beginPath();
        ctx.arc(x, z, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#f3d27a';
      ctx.font = `700 ${Math.round(side / 44)}px system-ui`;
      ctx.fillText(L(accent.labelRu, accent.labelEn), x, z - 20);
    }

    // G133: COMBAT dungeon doors (8) — purple arch marks so the family can find a run
    ctx.font = `600 ${Math.round(side / 52)}px system-ui`;
    const doorBoxes: MapBox[] = []; // W52
    const doorLabels: string[] = []; // W58
    const shortDoors: string[] = []; // W70
    shortDoorHits = []; // W73
    let doorsOffEdge = 0; // W72 QA
    for (const d of doors) {
      const x = X(d.x);
      const z = Z(d.z);
      ctx.fillStyle = '#5a3a8a';
      ctx.strokeStyle = '#e8d8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, z, 5, Math.PI, 0);
      ctx.lineTo(x + 5, z + 5);
      ctx.lineTo(x - 5, z + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const nm = DUNGEON_NAME[d.id];
      ctx.fillStyle = '#3d2860';
      // W58 (S-ebd4170): the name keeps off the village / camp / pool names and the doors already named (W34 placeLabel)
      let label = nm ? L(nm[0], nm[1]) : d.id;
      const avoid = [...frameAvoid, ...doorBoxes]; // W65 + W68: ferry, goal and pin labels too
      let lb = textBox(ctx, label, 0, 0);
      let at = placeLabel(x, z, lb.x1 - lb.x0, lb.y1 - lb.y0, avoid, 14);
      // W70 (S-8aabb38): on the kid map a name that still covers another label (crowded Lakeside) or runs off the map's
      // edge (Sunken Galleon at the east coast) shows its short form
      const offEdge = (px: number, wd: number) => px - wd / 2 < 1 || px + wd / 2 > side - 1;
      const fullNow = (fullUntil.get(d.id) ?? 0) > performance.now(); // W73 (S-56477d6): tapped — the full name for 2 s
      if (st.childMode && !fullNow && (labelHits(at.x, at.y, lb.x1 - lb.x0, lb.y1 - lb.y0, avoid) || offEdge(at.x, lb.x1 - lb.x0))) {
        const short = shortName(label);
        const sb = textBox(ctx, short, 0, 0);
        const sat = placeLabelAt(x, z + 14, sb.x1 - sb.x0, sb.y1 - sb.y0, avoid, 14);
        if (short !== label && !labelHits(sat.x, sat.y, sb.x1 - sb.x0, sb.y1 - sb.y0, avoid) && !offEdge(sat.x, sb.x1 - sb.x0)) {
          label = short;
          lb = sb;
          at = sat;
          shortDoors.push(d.id);
          shortDoorHits.push({ id: d.id, box: textBox(ctx, label, at.x, at.y) });
        }
      }
      // W73: a name that would still leave the map — a cut name is worse than a brush with a label: the kid map takes
      // the short form, and every map nudges it back inside
      if (offEdge(at.x, lb.x1 - lb.x0)) {
        if (st.childMode && !fullNow) {
          const short = shortName(label);
          if (short !== label) {
            label = short;
            lb = textBox(ctx, short, 0, 0);
            shortDoors.push(d.id);
            shortDoorHits.push({ id: d.id, box: textBox(ctx, label, at.x, at.y) });
          }
        }
        const hw = (lb.x1 - lb.x0) / 2;
        const nx = Math.max(hw + 1, Math.min(side - hw - 1, at.x));
        if (nx !== at.x) {
          at = { ...at, x: nx };
          const hb = shortDoorHits[shortDoorHits.length - 1];
          if (hb?.id === d.id) hb.box = textBox(ctx, label, at.x, at.y);
        }
      }
      if (fullNow) {
        // a soft card behind the full name so it reads over whatever it covers for these 2 s
        const fb = textBox(ctx, label, at.x, at.y);
        ctx.fillStyle = 'rgba(246,236,210,.92)';
        ctx.fillRect(fb.x0 - 2, fb.y0 - 1, fb.x1 - fb.x0 + 4, fb.y1 - fb.y0 + 2);
        ctx.fillStyle = '#3d2860';
      }
      ctx.fillText(label, at.x, at.y);
      if (offEdge(at.x, lb.x1 - lb.x0)) doorsOffEdge++; // W72 QA
      doorBoxes.push({ x0: x - 6, y0: z - 6, x1: x + 6, y1: z + 6 }, textBox(ctx, label, at.x, at.y)); // W52 + W58: the arch too
      doorLabels.push(`${d.id}:${Math.round(at.x - x)},${Math.round(at.y - z)}`);
    }
    canvas.dataset.doorLabels = doorLabels.join(';'); // W58 QA
    canvas.dataset.doorShort = shortDoors.join(','); // W70 QA
    canvas.dataset.doorOffEdge = String(doorsOffEdge); // W72 QA
    // W74 (S-32ae847): a soft dotted underline under every short name a kid can tap for the full one (doors, villages)
    const now74 = performance.now();
    const under = [
      ...shortDoorHits.filter((h) => (fullUntil.get(h.id) ?? 0) <= now74).map((h) => h.box),
      ...shortVillageHits.filter((h) => (fullUntil.get(`village:${h.id}`) ?? 0) <= now74).map((h) => h.box),
    ];
    if (under.length) {
      ctx.save();
      ctx.strokeStyle = 'rgba(61,42,20,.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([1.5, 2]);
      for (const b of under) {
        ctx.beginPath();
        ctx.moveTo(b.x0 + 1, b.y1 + 1);
        ctx.lineTo(b.x1 - 1, b.y1 + 1);
        ctx.stroke();
      }
      ctx.restore();
    }
    canvas.dataset.tapUnderlines = String(under.length); // W74 QA
    drawStableHorses(ctx, st, X, Z, side, [...frameAvoid, ...v2RegionBoxes, ...doorBoxes, ...springBoxes]); // W74 (S-278c062) + W77
    drawBuildCard(ctx, st, X, Z, side); // MAP-REAL-18
    // S-abd6077: a tapped short village name shows in full for 2 s, on a soft card over the cached base
    const fullVillages: string[] = [];
    for (const h of shortVillageHits) {
      if ((fullUntil.get(`village:${h.id}`) ?? 0) <= performance.now()) continue;
      ctx.save();
      ctx.font = h.font;
      ctx.textAlign = h.align;
      const fb = textBox(ctx, h.full, h.x, h.y);
      const hw = (fb.x1 - fb.x0) / 2;
      const cx = Math.max(hw + 3, Math.min(side - hw - 3, h.x)); // never cut at the map's edge
      const cb = textBox(ctx, h.full, cx, h.y);
      ctx.fillStyle = 'rgba(246,236,210,.94)';
      ctx.fillRect(Math.min(cb.x0, h.box.x0) - 2, cb.y0 - 1, Math.max(cb.x1, h.box.x1) - Math.min(cb.x0, h.box.x0) + 4, cb.y1 - cb.y0 + 2);
      ctx.fillStyle = '#3d2a14';
      ctx.fillText(h.full, cx, h.y);
      ctx.restore();
      fullVillages.push(h.id);
    }
    canvas.dataset.villageFull = fullVillages.join(','); // S-abd6077 QA
    canvas.dataset.villageShortBoxes = JSON.stringify(shortVillageHits.map((h) => [h.id, ...[h.box.x0, h.box.y0, h.box.x1, h.box.y1].map(Math.round)])); // S-abd6077 QA (map units)
    canvas.dataset.doorShortBoxes = JSON.stringify(shortDoorHits.map((h) => [h.id, ...[h.box.x0, h.box.y0, h.box.x1, h.box.y1].map(Math.round)])); // W73 QA (map units)
    canvas.dataset.doors = String(doors.length);
    canvas.dataset.doorIds = doors.map((d) => d.id).join(',');

    // family: others green when online, grey when offline (offline characters stay in the world, invulnerable)
    ctx.font = `600 ${Math.round(side / 50)}px system-ui`;
    let n = 1;
    let others = 0;
    for (const [id, m] of Object.entries(st.players ?? {})) {
      if (id === st.activeId) continue;
      const p = st.slices[id]?.player.position;
      if (!p) continue;
      n++;
      others++;
      ctx.fillStyle = m.online ? '#2e9d3a' : '#8a8a8a';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(X(p.x), Z(p.z), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = m.online ? '#1d5a24' : '#555';
      ctx.fillText(L(`Игрок ${n}`, `Player ${n}`) + (m.online ? '' : L(' (не в сети)', ' (offline)')), X(p.x), Z(p.z) - 11);
    }
    canvas.dataset.others = String(others);
    drawLife(ctx, st, X, Z, side); // MAP-REAL-24: caravans on the trails, village people at work on the close-up
    drawCompanions(ctx, st, X, Z, side); // W47 (S-3c89c35)
    drawWalk(ctx, st, X, Z); // W22: the walk the map tap started (route + flag)
    const me = st.player;
    const px = X(me.position.x);
    const pz = Z(me.position.z);
    zoomAt(px, pz); // W39
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(Math.PI - me.yaw);
    ctx.fillStyle = '#c0281e';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7a1610';
    ctx.font = `700 ${Math.round(side / 46)}px system-ui`;
    // W52 (S-1f24c6b): «You» keeps off the camp / village / dungeon names (W34 placeLabel, as on the v1 map)
    const you = L('Вы', 'You');
    const at = placeLabel(px, pz, ctx.measureText(you).width + 4, Math.round(side / 46) + 4, [...frameAvoid, ...doorBoxes]); // W65 + W68
    canvas.dataset.you = `${Math.round(at.x - px)},${Math.round(at.y - pz)}`;
    ctx.fillText(you, at.x, at.y);
    drawLairCard(ctx, g, side); // ==== COMBAT ==== MAP-LAIRS-3 the tapped lair's card on top
    canvas.dataset.ms = (performance.now() - t0).toFixed(2);
  }

  // W23: v1 child map — shaded ground, the lake, villages, camp, you, and the walk (route + flag)
  let v1Key = '';
  let v1View: MapView | null = null;
  let v1Boxes: MapBox[] = []; // W34: camp / village labels on the v1 base
  let v1Relief = false; // MAP-REAL-2: the cached v1 base already has the relief
  let v1Ctx: { key: string; c: ReturnType<typeof createHeightContext> } | null = null;
  /** MAP-REAL-2: the v1 relief of the framed view (null while it is built; the base redraws when it is ready). */
  function reliefV1(g: Game, vw: MapView): HTMLCanvasElement | null {
    const st = g.state;
    const ck = `${st.seed}|${st.mapId}`;
    if (v1Ctx?.key !== ck) v1Ctx = { key: ck, c: createHeightContext(st.seed, st.mapId, 1) };
    const c = v1Ctx.c;
    const key = `${ck}|${Math.round(vw.cx)}|${Math.round(vw.cz)}|${Math.round(vw.half)}`;
    const st1 = g.state;
    const woods1 = coarseWoods(v1MapWoodsAt(st1, (hx, hz) => g.heightAt(hx, hz)), ((2 * vw.half) / RES) * 2); // MAP-REAL-9; W125/W126: the woods that stand
    return reliefCanvasV1(`${key}|t${v1TreesVersion()}`, (x, z) => g.heightAt(x, z), vw, c.waterLevel, { x: c.lake.x, z: c.lake.z, r: c.lakeRadius }, woods1);
  }
  function drawV1(g: Game): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1) * (zoom === 2 ? 2 : 1); // W40: zoomed = drawn at 2× resolution (crisp text); MAP-REAL-17: the close-up is true scale
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const st = g.state;
    const cu = zoom >= 4 ? closeViewV1(g) : null; // MAP-REAL-17: the family map's close-up window
    const key = `v1|t${v1TreesVersion()}|w${v1WoodsKnownVersion()}|${st.seed}|${st.mapId}|${side}|${dpr}|${getLocale()}|${st.villages.map((v) => v.id).join()}|${st.childMode ? 1 : 0}${cu ? `|cu${cu.cx},${cu.cz},${cu.half}|b${villageStateKey(st.villages.flatMap((v) => v.buildings))}|pb${buildsKey(st.builds ?? [])}` : ''}`; // MAP-REAL-6: the scale bar moves above a child's goal button W126: + the v1 trees version (the woods layer) W128: + the found-woods version
    if (key !== v1Key || !v1View) v1View = cu ?? kidV1View(g);
    const vw = v1View;
    canvas.dataset.close = cu ? `${cu.cx},${cu.cz},${cu.half}` : ''; // MAP-REAL-17 e2e
    const relief = reliefV1(g, vw); // MAP-REAL-2: the realistic relief of this view once it is built
    canvas.dataset.relief = relief ? '1' : '0';
    canvas.dataset.reliefWin = cu && relief ? '1' : '0'; // MAP-REAL-17: the close-up's own relief
    canvas.dataset.reliefRes = relief ? String(relief.width) : '0'; // MAP-REAL-7: 512 when zoomed and ready
    const k = side / (2 * vw.half);
    const X = (x: number) => (x - vw.cx + vw.half) * k;
    const Z = (z: number) => (z - vw.cz + vw.half) * k;
    canvas.dataset.half = String(vw.half);
    canvas.dataset.cx = String(vw.cx);
    canvas.dataset.cz = String(vw.cz);
    if (key !== v1Key || (relief && !v1Relief)) {
      v1Relief = !!relief;
      base.width = base.height = Math.round(side * dpr);
      drawKidV1Base(base.getContext('2d')!, g, vw, side, dpr, (id) => L(...(VILLAGE_NAME[id] ?? [id, id])), L('Лагерь', 'Camp'), relief, !!cu, L('Ручей', 'Brook'), L); // W126: + the woods layer
      const sbc = base.getContext('2d')!; // MAP-REAL-6: the same printed scale bar on the v1 map
      sbc.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawScaleBar(sbc, side, side / (2 * vw.half), !!g.state.childMode);
      v1Boxes = kidV1LabelBoxes(g, vw, side, (id) => L(...(VILLAGE_NAME[id] ?? [id, id])), L('Лагерь', 'Camp')); // W34
      v1Key = key;
      baseKey = ''; // the v2 base must redraw if the world switches
    }
    if (canvas.width !== base.width) {
      canvas.style.width = canvas.style.height = `${side}px`;
      canvas.width = canvas.height = base.width;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    title.textContent = st.childMode ? L('Карта мира — нажми, куда идти', 'World map — tap where to go') : L('Карта мира', 'World map'); // W31: adults too
    const goal = mainTarget(st)?.target;
    canvas.dataset.goal = goal ? `${Math.round(goal.x)},${Math.round(goal.z)}` : '';
    if (!goal) canvas.dataset.goalBox = ''; // W68
    frameAvoid = [...v1Boxes]; // W68 (and the ferry no longer reads the v2 boxes on the v1 map)
    frameAvoid.push(...drawMapStraw(ctx, g, X, Z, side, frameAvoid)); // S-fbcf548: 🎯 straw targets on the child map
    if (goal) drawGoal(ctx, goal, X, Z, side, performance.now() / 1000); // W27: the quest goal on the v1 child map
    syncGoBtn(st, goal);
    syncHorse(ctx, st, X, Z); // S-f1ed640
    drawLife(ctx, st, X, Z, side); // MAP-REAL-24: caravans on the trails, village people at work on the close-up
    drawCompanions(ctx, st, X, Z, side); // W47 (S-3c89c35)
    drawStableHorses(ctx, st, X, Z, side, frameAvoid); // W75 (S-6afaf84): the toddler 🐴 on the v1 child map too
    drawBuildCard(ctx, st, X, Z, side); // MAP-REAL-18
    crumbsQa(drawCrumbs(ctx, crumbTrail.crumbs, X, Z)); // W101 (S-2b31e8d): the way back to camp
    drawWalk(ctx, st, X, Z);
    drawFerry(ctx, st, X, Z, side); // W38
    drawPin(ctx, X, Z, side, performance.now() / 1000); // S-fef2336: «Show on the map» from the market works in v1 too
    drawMe(ctx, st, X, Z, side, frameAvoid); // W68: + goal, ferry and pin labels
  }
  /** W74 (S-278c062): the toddler map shows a 🐴 at each village stable (no word to read), on a clear spot beside it.
   *  W75 (S-a98a8a2): each 🐴 is a finger-sized tap target that walks to that stable's gate; S-6afaf84: v1 maps too. */
  let stableHits: { id: string; px: number; py: number; r: number; gate: { x: number; z: number } }[] = [];
  /** MAP-REAL-24: what moves — caravans on every zoom, village people (not fights) on the ×4 / ×8 close-up. */
  function drawLife(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number, side: number): void {
    const close = zoom >= 4 && closeView;
    const v2w = st.worldV === 2;
    const cars = drawCaravans(ctx, st.caravans ?? [], st.villages, X, Z, side, close ? 1.4 : 1, (c) => roadAhead(c as CaravanState, st.villages.find((v) => v.id === (c as CaravanState).fromId), st.villages.find((v) => v.id === c.toId), v2w), (c) => cartCrossings(c as CaravanState, st.villages.find((v) => v.id === (c as CaravanState).fromId), st.villages.find((v) => v.id === c.toId), v2w).ahead); // MAP-REAL-26: the road ahead (-28: its crossings)
    const people = close ? drawPeople(ctx, st.npcs ?? [], X, Z, side / (2 * closeView!.half), side, performance.now() / 1000) : 0;
    canvas.dataset.life = `${cars},${people}`;
    const ours = drawOurCart(ctx, st.cart, X, Z, side, close ? 1.4 : 1); // MAP-REAL-33: the family's own cart, where it was left
    canvas.dataset.ourCart = ours ? '1' : '0';
    if (ours && caravanCard?.id === OUR_CART && caravanCard.until > performance.now() && st.cart) {
      const ahead = v2w && cartWay.pts ? wayAhead(cartWay.pts, st.player.position) : null; // MAP-REAL-38: on foot, and riding when you have a horse
      const trip = ahead ? travelText(wayTime(ahead, WALK_SPEED, (hx, hz) => getGame().heightAt(hx, hz)), st.player.mounted || st.horses.some((h) => h.tamed) ? wayTime(ahead, RIDE_SPEED, (hx, hz) => getGame().heightAt(hx, hz)) : null, getLocale() === 'ru') : undefined;
      const text = ourCartText(st.cart, st.player.position, getLocale() === 'ru', v2w && cartWay.pts ? cartWay.m : undefined, trip); // MAP-REAL-34: by trail
      canvas.dataset.caravanCard = OUR_CART;
      canvas.dataset.caravanCardText = text;
      paperCard(ctx, text, ourCartStats.px, ourCartStats.py, side);
      return;
    }
    // MAP-REAL-25: the tapped cart's card (where from → where to · load) over everything near it
    const c = caravanCard && caravanCard.until > performance.now() ? (st.caravans ?? []).find((q) => q.id === caravanCard!.id) : undefined;
    const h = c ? mapLifeStats.hits.find((q) => q.id === c.id) : undefined;
    canvas.dataset.caravanCard = c && h ? c.id : '';
    if (!c || !h) return;
    let text = caravanCardText(c, (id) => { const n = VILLAGE_NAME[id]; return n ? L(n[0], n[1]) : st.villages.find((v) => v.id === id)?.name?.[getLocale() === 'ru' ? 'ru' : 'en'] ?? id; });
    const cs = c as CaravanState;
    const left = roadLeft(cs, st.villages.find((v) => v.id === cs.fromId), st.villages.find((v) => v.id === cs.toId), st.worldV === 2); // MAP-REAL-27: ETA by road
    if (left !== null) text += ` · ${etaText(left, (cs.horse ? 3.2 : 2.2) * ROAD_PACE * (CART_WEATHER[st.weather] ?? 1), getLocale() === 'ru')}`;
    const at = cartCrossings(cs, st.villages.find((v) => v.id === cs.fromId), st.villages.find((v) => v.id === cs.toId), st.worldV === 2).now; // MAP-REAL-28
    if (at) text += ` · ${crossingText(at.kind, getLocale() === 'ru')}`;
    else if (left !== null && wetLevel(roadWet.w) >= 2) text += ` · ${L('грязь на дороге', 'muddy road')}`; // MAP-REAL-32
    canvas.dataset.caravanCardText = text;
    paperCard(ctx, text, h.px, h.py, side);
  }
  /** MAP-REAL-25/33: a paper card with one line of text just above a spot on the map. */
  function paperCard(ctx: CanvasRenderingContext2D, text: string, px: number, py: number, side: number): void {
    ctx.save();
    ctx.font = `700 ${Math.max(12, Math.round(side / 34))}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bx = textBox(ctx, text, 0, 0);
    const hw = (bx.x1 - bx.x0) / 2;
    const hh = (bx.y1 - bx.y0) / 2;
    const cx = Math.max(hw + 6, Math.min(side - hw - 6, px));
    const cy = Math.max(hh + 6, py - hh - 16);
    ctx.fillStyle = 'rgba(246,236,210,.96)';
    ctx.strokeStyle = '#6b4a24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - hw - 6, cy - hh - 4, hw * 2 + 12, hh * 2 + 8, 6);
    else ctx.rect(cx - hw - 6, cy - hh - 4, hw * 2 + 12, hh * 2 + 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d2a14';
    ctx.fillText(text, cx, cy);
    ctx.restore();
  }
  /** MAP-REAL-25: the cart whose card shows (an adult's tap, any zoom). */
  let caravanCard: { id: string; until: number } | null = null;
  function caravanTapCard(e: PointerEvent): boolean {
    const r = canvas.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const px = ((e.clientX - r.left) * side) / Math.max(1, r.width);
    const py = ((e.clientY - r.top) * side) / Math.max(1, r.height);
    if (ourCartAtTap(px, py)) { // MAP-REAL-33: our own cart first
      caravanCard = { id: OUR_CART, until: performance.now() + 4000 };
      canvas.dataset.caravanTap = OUR_CART;
      if (getGame().state.worldV === 2) toggleCartWay(cartWay); // MAP-REAL-34: tap shows its way, the next tap hides it
      return true;
    }
    const hit = caravanAtTap(mapLifeStats.hits, px, py);
    if (!hit) return false;
    caravanCard = { id: hit.id, until: performance.now() + 4000 };
    canvas.dataset.caravanTap = hit.id;
    return true;
  }
  /** MAP-REAL-29: a bridge's card on the v2 close-up (after pieces, houses and carts: a cart on a bridge keeps its own card). */
  function bridgeTapCard(e: PointerEvent, g: Game): boolean {
    if (g.state.worldV !== 2) return false;
    const r = canvas.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const bh = bridgeAtTap(bridgeHits, ((e.clientX - r.left) * side) / Math.max(1, r.width), ((e.clientY - r.top) * side) / Math.max(1, r.height));
    if (!bh) return false;
    bridgeCard = { i: bh.i, until: performance.now() + 4000 };
    canvas.dataset.bridgeTap = String(bh.i);
    return true;
  }
  /** MAP-REAL-18: tap targets of the family's builds on the v2 close-up, and the piece whose card shows (adults). */
  let buildHits: BuildHit[] = [];
  let buildCard: { uid: string; until: number } | null = null;
  let villageCard: { id: string; until: number } | null = null; // MAP-REAL-22
  let bridgeHits: BridgeHit[] = []; // MAP-REAL-29
  let bridgeList: readonly MapBridge[] = [];
  let bridgeCard: { i: number; until: number } | null = null;
  /** MAP-REAL-23: what the village's current build stage still waits for (null when this building is not its project). */
  const villageShort = (st: Game['state'], id: string): Partial<Record<string, number>> | null => {
    const v = st.villages.find((q) => q.project?.buildingId === id);
    return v ? projectShortage(v) : null;
  };
  /** MAP-REAL-18: an adult's tap on one of the family's pieces on the close-up → its card for 4 s (no walk). */
  function tapPx(e: PointerEvent): { px: number; py: number } {
    const r = canvas.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28)); // as the tap → world code below
    return { px: ((e.clientX - r.left) * side) / Math.max(1, r.width), py: ((e.clientY - r.top) * side) / Math.max(1, r.height) };
  }
  function pieceTapCard(e: PointerEvent, g: Game): boolean {
    const { px, py } = tapPx(e);
    const bt = buildAtTap(g.state.worldV === 2 ? buildHits : kidV1Builds.hits, px, py);
    if (!bt) return false;
    buildCard = { uid: bt.uid, until: performance.now() + 4000 };
    canvas.dataset.buildTap = bt.uid;
    return true;
  }
  function houseTapCard(e: PointerEvent): boolean {
    const { px, py } = tapPx(e);
    const vt = villageAtTap(mapBuildingsStats.hits, px, py); // MAP-REAL-22: a village building's card
    if (!vt) return false;
    villageCard = { id: vt.id, until: performance.now() + 4000 };
    canvas.dataset.villageBuildTap = vt.id;
    return true;
  }
  function drawBuildCard(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number, side: number): void {
    // MAP-REAL-19: on the close-ups a pulsing red ring round every piece that needs repair (kids see it too: help fix it)
    canvas.dataset.wornRings = String(zoom >= 4 ? drawWornRings(ctx, st.builds ?? [], X, Z, side / (2 * (closeView?.half ?? 1)), side, performance.now() / 1000) : 0);
    const b = buildCard && buildCard.until > performance.now() && zoom >= 4 ? (st.builds ?? []).find((q) => q.uid === buildCard!.uid) : undefined;
    canvas.dataset.buildCard = b ? b.uid : '';
    // MAP-REAL-22: or a village building's card
    const vb = !b && villageCard && villageCard.until > performance.now() && zoom >= 4 ? st.villages.flatMap((v) => v.buildings).find((q) => q.id === villageCard!.id) : undefined;
    canvas.dataset.villageCard = vb ? vb.id : '';
    const br = !b && !vb && bridgeCard && bridgeCard.until > performance.now() && zoom >= 4 && st.worldV === 2 ? bridgeList[bridgeCard.i] : undefined; // MAP-REAL-29
    canvas.dataset.bridgeCard = br ? String(bridgeCard!.i) : '';
    if (!b && !vb && !br) return;
    const text = br ? bridgeCardText(br, getLocale() === 'ru') : b
      ? buildCardText(b, tr, L('нужен ремонт', 'needs repair'), st.player.position, L('м', 'm')) // MAP-REAL-19: + how far, which way
      : villageCardText(vb!, kitName(vb!.type), { level: L('ур.', 'level'), building: L('строится', 'building'), repair: L('нужен ремонт', 'needs repair'), kept: L('хранит мир', 'kept by the world'), waits: L('ждёт', 'waits for'), ready: L('всё есть', 'has what it needs') }, villageShort(st, vb!.id)); // MAP-REAL-23: + what the stage waits for
    const at: { x: number; z: number } = b ?? vb ?? br!;
    ctx.save();
    ctx.font = `700 ${Math.max(12, Math.round(side / 34))}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bx = textBox(ctx, text, 0, 0);
    const hw = (bx.x1 - bx.x0) / 2;
    const hh = (bx.y1 - bx.y0) / 2;
    const cx = Math.max(hw + 6, Math.min(side - hw - 6, X(at.x)));
    const cy = Math.max(hh + 6, Z(at.z) - hh - 14);
    ctx.fillStyle = 'rgba(246,236,210,.96)';
    ctx.strokeStyle = '#6b4a24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - hw - 6, cy - hh - 4, hw * 2 + 12, hh * 2 + 8, 6);
    else ctx.rect(cx - hw - 6, cy - hh - 4, hw * 2 + 12, hh * 2 + 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d2a14';
    ctx.fillText(text, cx, cy);
    ctx.restore();
    canvas.dataset.buildCardText = text;
  }
  /** W78 (S-d6cf770): a tapped stable 🐴 on the reader map shows its name card until then (ms, performance.now). */
  const stableCardUntil = new Map<string, number>();
  function drawStableHorses(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number, side: number, avoidIn: MapBox[]): void {
    const horses: string[] = [];
    stableHits = [];
    const tod = !!opts.toddler?.();
    const reader = !tod && !!st.childMode; // W78: the 9-year-old reads the map — the 🐴 with its free stalls, tap = name card
    const adult = !st.childMode; // W79 (S-c7f91c9): grown-ups see the 🐴 only where the family horse stands
    const cards: string[] = [];
    if (tod || reader || adult) {
      ctx.save();
      ctx.font = `${Math.round(side / 30)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const avoid = [...avoidIn];
      const t = performance.now() / 1000;
      const cardsToDraw: { text: string; x: number; y: number }[] = [];
      for (const s of stables(st)) {
        const sx = X(s.x);
        const sz = Z(s.z);
        if (sx < 0 || sz < 0 || sx > side || sz > side) continue; // outside this map's view
        ctx.font = `${Math.round(side / 30)}px system-ui`;
        const hb = textBox(ctx, '🐴', 0, 0);
        const at = clearSpot(sx, sz, (hb.x1 - hb.x0) * 1.25, (hb.y1 - hb.y0) * 1.25, avoid, side);
        const rad = Math.max(hb.x1 - hb.x0, hb.y1 - hb.y0) * 0.62;
        const inside = stabledHorses(st, s);
        const free = Math.max(0, s.cap - inside.length);
        const ours = inside.some((h) => h.tamed);
        if (adult && !ours) continue;
        if (tod && ours) {
          // W78 (S-20d2757): the stable where the family horse stands breathes a soft gold ring
          ctx.strokeStyle = `rgba(224,160,30,${(0.75 + 0.25 * Math.sin(t * Math.PI * 1.25)).toFixed(2)})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(at.x, at.y, rad * (1.2 + 0.12 * Math.sin(t * Math.PI * 1.25)), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(246,236,210,.9)';
        ctx.beginPath();
        ctx.arc(at.x, at.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3d2a14';
        ctx.fillText('🐴', at.x, at.y);
        if (reader) {
          // W78 (S-497d288): free stalls in a small green pill at the badge's lower right (grey 0 = full)
          const px = at.x + rad * 0.85;
          const py = at.y + rad * 0.7;
          const pr = Math.max(7, rad * 0.5);
          ctx.fillStyle = free > 0 ? '#2f6b2a' : '#8a8073';
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = `800 ${Math.round(pr * 1.3)}px system-ui`;
          ctx.fillStyle = '#fff';
          ctx.fillText(String(free), px, py + 0.5);
          if ((stableCardUntil.get(s.villageId) ?? 0) > performance.now()) {
            const vn = VILLAGE_NAME[s.villageId];
            const vname = vn ? L(vn[0], vn[1]) : s.villageId;
            cardsToDraw.push({ text: L(`Конюшня: ${vname} · свободно ${free} из ${s.cap}`, `${vname} stable · ${free} of ${s.cap} stalls free`), x: at.x, y: at.y - rad - 12 });
            cards.push(s.villageId);
          }
        }
        avoid.push(textBox(ctx, '🐴', at.x, at.y));
        horses.push(`${s.villageId}:${Math.round(at.x)},${Math.round(at.y)}:${Math.round(at.c ?? 0)}:${free}:${ours ? 1 : 0}`); // QA: px² it still covers, free stalls, family horse inside
        stableHits.push({ id: s.villageId, px: at.x, py: at.y, r: Math.max(rad * 1.4, 18), gate: stableGate(s) });
      }
      // the name cards go on top of every badge, kept inside the map
      ctx.font = `700 ${Math.max(12, Math.round(side / 34))}px system-ui`;
      for (const c of cardsToDraw) {
        const b = textBox(ctx, c.text, 0, 0);
        const hw = (b.x1 - b.x0) / 2;
        const hh = (b.y1 - b.y0) / 2;
        const cx = Math.max(hw + 6, Math.min(side - hw - 6, c.x));
        const cy = Math.max(hh + 6, c.y);
        ctx.fillStyle = 'rgba(246,236,210,.96)';
        ctx.strokeStyle = '#6b4a24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx - hw - 6, cy - hh - 4, hw * 2 + 12, hh * 2 + 8, 6);
        else ctx.rect(cx - hw - 6, cy - hh - 4, hw * 2 + 12, hh * 2 + 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3d2a14';
        ctx.fillText(c.text, cx, cy);
      }
      ctx.restore();
    }
    canvas.dataset.stableHorses = horses.join(';'); // W74 QA
    canvas.dataset.stableCard = cards.join(','); // W78 QA
  }
  /** W47 (S-3c89c35): Adam and (AI-led) Jacqueline with their names, so a child can find them on the map. */
  let companionHits: CompanionHit[] = [];
  function drawCompanions(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number, side: number): void {
    // one right beside the child is with them (and would hide the «You» arrow): only the ones to find are drawn
    const fs = Math.max(11, Math.round(side / 40));
    const me = st.player.position;
    const list = mapCompanions(st).filter((c) => Math.hypot(X(c.x) - X(me.x), Z(c.z) - Z(me.z)) > fs * 2);
    canvas.dataset.companions = list.map((c) => c.id).join(',');
    // W50 (S-913dac5): a tap on a badge walks to that companion (a finger-sized target, the badge and its name)
    companionHits = list.map((c) => ({ id: c.id, px: X(c.x), py: Z(c.z) + fs * 0.5, r: fs * 1.6, x: c.x, z: c.z }));
    canvas.dataset.companionHits = companionHits.map((h) => `${h.id}:${Math.round(h.px)},${Math.round(h.py)}`).join(';'); // QA
    if (!list.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of list) {
      const x = X(c.x);
      const z = Z(c.z);
      ctx.fillStyle = 'rgba(255,248,225,.92)';
      ctx.strokeStyle = c.id === 'adam' ? '#d98a1c' : '#b04a9a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, z, fs * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `${fs}px system-ui`;
      ctx.fillText(c.icon, x, z + 1);
      ctx.font = `700 ${Math.round(fs * 0.8)}px system-ui`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,248,225,.95)';
      const name = c.id === 'adam' ? L('Адам', 'Adam') : L('Жаклин', 'Jacqueline');
      ctx.strokeText(name, x, z + fs * 1.45);
      ctx.fillStyle = '#4a3010';
      ctx.fillText(name, x, z + fs * 1.45);
    }
    ctx.restore();
  }
  /** W38 (S-3ca8d7b): the Lakeside ferry — both piers, the boat where it is now, and when it next waits at each pier. */
  /** W65: the ferry wait labels drawn this frame — the dungeon names and «You» keep off them. */
  let ferryBoxes: MapBox[] = [];
  function drawFerry(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number, side: number): void {
    const f = st.boats?.find((b) => b.id === FERRY_ID);
    if (!f?.piers) {
      ferryBoxes = [];
      canvas.dataset.ferry = '';
      return;
    }
    const fs = Math.max(10, Math.round(side / 44));
    const marks = pierTimes(f.piers, st.simTime);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // the route: a dotted line between the piers
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(40,70,110,.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(marks[0]!.x), Z(marks[0]!.z));
    for (const m of marks.slice(1)) ctx.lineTo(X(m.x), Z(m.z));
    ctx.stroke();
    ctx.setLineDash([]);
    const me = st.player.position;
    ferryBoxes = [];
    const nearPier = marks.reduce((a, b) => (Math.hypot(b.sx - me.x, b.sz - me.z) < Math.hypot(a.sx - me.x, a.sz - me.z) ? b : a)).id;
    for (const m of marks) {
      // the pier: a plank from the shore to the mooring
      ctx.strokeStyle = '#6a4a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(X(m.sx), Z(m.sz));
      ctx.lineTo(X(m.x), Z(m.z));
      ctx.stroke();
      // W48 (S-a98038a): on the child map the wait at the child's own (nearest) pier is big, on a pill, in words a
      // child reads at a glance; the far pier keeps the small label (two pills would crowd the lake)
      const kid = !!st.childMode && m.id === nearPier;
      const lfs = kid ? Math.round((fs * 1.4) / Math.sqrt(zoom === 2 ? 2 : 1)) /* MAP-REAL-14: ×4 is true scale */ : fs; // grows a little when zoomed (W39 scales the canvas), not 2x
      const txt = kid
        ? m.eta <= 0
          ? `⛴ ${L('сейчас!', 'now!')}`
          : `⛴ ${L('через', 'in')} ${m.eta} ${L('с', 's')}`
        : m.eta <= 0
          ? `⛴ ${L('сейчас', 'now')}`
          : `⛴ ${m.eta} ${L('с', 's')}`;
      ctx.font = `700 ${lfs}px system-ui`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,248,230,.92)';
      // past the mooring, over the water (village names sit on the land side)
      const dx = X(m.x) - X(m.sx);
      const dy = Z(m.z) - Z(m.sz);
      const dl = Math.hypot(dx, dy) || 1;
      const tw = ctx.measureText(txt).width;
      const off = lfs * 1.6 + tw * 0.35 * Math.abs(dx / dl);
      // W65 (S-895ddee): the wait label (the kid pill too) keeps off the village / camp / pool names and the other pier's
      const bw = kid ? tw + lfs * 0.9 : tw + 4;
      const bh = kid ? lfs * 1.5 : lfs + 4;
      const at = placeLabelAt(X(m.x) + (dx / dl) * off, Z(m.z) + (dy / dl) * off, bw, bh, frameAvoid, Math.round(bh * 0.9)); // W68: frameAvoid
      const lx = at.x;
      const ly = at.y;
      ferryBoxes.push({ x0: lx - bw / 2, y0: ly - bh / 2, x1: lx + bw / 2, y1: ly + bh / 2 });
      frameAvoid.push(ferryBoxes[ferryBoxes.length - 1]!);
      if (kid) {
        const w = bw;
        const h = bh;
        ctx.fillStyle = 'rgba(255,248,230,.95)';
        ctx.strokeStyle = m.eta <= 0 ? '#2e8a3a' : '#3a5f90';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(lx - w / 2, ly - h / 2, w, h, h / 2);
        else ctx.rect(lx - w / 2, ly - h / 2, w, h);
        ctx.fill();
        ctx.stroke();
      } else ctx.strokeText(txt, lx, ly);
      ctx.fillStyle = m.eta <= 0 ? '#1f6a2a' : '#284670';
      ctx.fillText(txt, lx, ly);
    }
    // the boat itself
    ctx.font = `${fs + 4}px system-ui`;
    ctx.fillText('⛴', X(f.x), Z(f.z));
    ctx.restore();
    canvas.dataset.ferry = marks.map((m) => `${m.id}:${m.eta}`).join(',');
    canvas.dataset.ferryBoxes = JSON.stringify(ferryBoxes.map((b) => [b.x0, b.y0, b.x1, b.y1].map(Math.round))); // W65 (e2e)
    canvas.dataset.labelBoxes = JSON.stringify(v2Boxes.map((b) => [b.x0, b.y0, b.x1, b.y1].map(Math.round)));
    canvas.dataset.poolBox = poolBox ? JSON.stringify([poolBox.x0, poolBox.y0, poolBox.x1, poolBox.y1].map(Math.round)) : '';
    canvas.dataset.ferryKid = st.childMode ? nearPier : ''; // W48: which pier has the big label
  }
  /** WQ4 A7: the "Show on map" pin (pulsing red ring + label); v2 and, since S-fef2336, the v1 map too. */
  function drawPin(ctx: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, side: number, t: number): void {
    canvas.dataset.pin = pin ? `${Math.round(pin.x)},${Math.round(pin.z)}` : '';
    if (pin) {
      const x = X(pin.x);
      const z = Z(pin.z);
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, z, 11 + 4 * Math.sin(t * 5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(x, z, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `700 ${Math.round(side / 38)}px system-ui`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f6ecd2';
      const txt = `${pin.icon ?? '📍'} ${pin.label ?? L('Здесь', 'Here')}`;
      // W68 (S-c05744c): above the ring unless that covers another name, then the W34 tries
      frameAvoid.push({ x0: x - 15, y0: z - 15, x1: x + 15, y1: z + 15 });
      const lb = textBox(ctx, txt, 0, 0);
      const at = placeLabelAt(x, z - 20, lb.x1 - lb.x0, lb.y1 - lb.y0, frameAvoid, Math.round((lb.y1 - lb.y0) * 1.2));
      ctx.strokeText(txt, at.x, at.y);
      ctx.fillStyle = '#7a1f14';
      ctx.fillText(txt, at.x, at.y);
      frameAvoid.push(textBox(ctx, txt, at.x, at.y));
      canvas.dataset.pinLabel = `${Math.round(at.x)},${Math.round(at.y)}`;
    }
  }
  /** Quest goal: a pulsing gold ring and "<icon> Goal" (v2 since W4c; the v1 child map since W27). */
  function drawGoal(ctx: CanvasRenderingContext2D, goal: { x: number; z: number; icon: string }, X: (x: number) => number, Z: (z: number) => number, side: number, t: number, left?: number, trip?: string): void {
    const x = X(goal.x);
    const z = Z(goal.z);
    ctx.strokeStyle = '#d9a400';
    const gs = zoom >= 4 ? 0.6 : 1; // MAP-REAL-16: a smaller ring over a village plan
    ctx.lineWidth = 3 * gs;
    ctx.beginPath();
    ctx.arc(x, z, (9 + 3 * Math.sin(t * 4)) * gs, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b38600';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(side / 40)}px system-ui`;
    // W68 (S-c05744c): above the ring unless that covers a village / finds / other name, then the W34 tries
    const txt = goalLabel(goal.icon, getLocale() === 'ru', left, !!opts.toddler?.(), trip); // MAP-REAL-37: «📜 Goal · 420 m» (-38: · ≈ 3 min 🚶)
    canvas.dataset.goalLabel = txt;
    frameAvoid.push({ x0: x - 12, y0: z - 12, x1: x + 12, y1: z + 12 });
    const lb = textBox(ctx, txt, 0, 0);
    const at = placeLabelAt(x, z - 18, lb.x1 - lb.x0, lb.y1 - lb.y0, frameAvoid, Math.round((lb.y1 - lb.y0) * 1.2));
    const lw = (lb.x1 - lb.x0) / 2 + 4; // MAP-REAL-38: the longer «Goal · 710 m · ≈ 3 min 🚶» stays inside the map
    at.x = Math.max(lw, Math.min(side - lw, at.x));
    at.y = Math.max(lb.y1 - lb.y0, Math.min(side - (lb.y1 - lb.y0), at.y));
    ctx.fillText(txt, at.x, at.y);
    const gb = textBox(ctx, txt, at.x, at.y);
    frameAvoid.push(gb);
    canvas.dataset.goalBox = JSON.stringify([gb.x0, gb.y0, gb.x1, gb.y1].map(Math.round)); // W68 (e2e)
  }
  /** W27 (S-4ca26a7): the child's big "go to the goal" button, shown when there is a goal a real walk away. */
  let goGoal: { x: number; z: number } | null = null;
  function syncGoBtn(st: Game['state'], quest: { x: number; z: number } | null | undefined): void {
    const goal = pin ?? quest; // S-7de21a1: a «Show on the map» pin (e.g. the market's nearest village) wins over the quest goal
    const show = !!goal && !!st.childMode && mapWalkAllowed(st, st.player.position, goal);
    goGoal = show ? { x: goal!.x, z: goal!.z } : null;
    goBtn.style.display = show ? '' : 'none';
    goBtn.dataset.to = show && pin ? 'pin' : show ? 'goal' : '';
    goBtn.textContent = pin ? L('⭐ Идти туда', '⭐ Walk there') : L('⭐ Идти к цели', '⭐ Go to the goal');
  }
  /** W64 (S-7ee2a24): «🏊 Go swimming» for a child away from the swimming hole; sits above the goal button when both show. */
  let swimTo: { x: number; z: number } | null = null;
  let drinkAt: { id: string; x: number; z: number } | null = null; // W80
  function syncSwim(st: Game['state'], w: World2Model | null | undefined, side: number): void {
    const to = swimWalkTarget(w);
    const p = st.player.position;
    swimTo = showSwimButton(st.childMode, to, p.x, p.z) ? to : null;
    // W79 (S-738752d): a thirsty child gets «💧 Drink» on the same button, walking to the nearest roadside spring
    const drink = st.worldV === 2 ? drinkTarget(st, p, roadsideSights(findCtx(getGame()))) : null;
    if (drink) swimTo = { x: drink.x, z: drink.z };
    drinkAt = drink; // W80: draw() rings that 💧
    canvas.dataset.drink = drink?.id ?? ''; // W79 QA
    swimBtn.style.display = swimTo ? '' : 'none';
    swimBtn.textContent = drink ? L('💧 Попить', '💧 Go drink') : L('🏊 Иди купаться', '🏊 Go swimming');
    const goShown = goBtn.style.display !== 'none';
    // W65 (S-4121246): the button must not cover the 🏊 mark it walks to (nor the goal button): first free of
    // above the goal button / left of it in the bottom row / higher up on the right
    const gh = goBtn.offsetHeight || 48;
    const gw = goBtn.offsetWidth || 160;
    const spots: [string, string][] = [
      ['10px', goShown ? `${Math.round(18 + gh)}px` : '10px'],
      [goShown ? `${Math.round(20 + gw)}px` : '10px', goShown ? '10px' : `${Math.round(18 + gh)}px`],
      [`${Math.round(20 + gw)}px`, `${Math.round(18 + gh)}px`],
      ['10px', `${Math.round(26 + 2 * gh)}px`],
    ];
    swimBtn.dataset.spot = '0';
    if (!swimTo) return;
    const cr = canvas.getBoundingClientRect();
    const k = cr.width / Math.max(1, side);
    const pb = poolBox && { left: cr.left + poolBox.x0 * k, top: cr.top + poolBox.y0 * k, right: cr.left + poolBox.x1 * k, bottom: cr.top + poolBox.y1 * k };
    // the other map buttons it must not cover: the goal, the horse and the world switch
    const others = [goBtn, horseBtn, toV1, toV2].filter((b) => b.style.display !== 'none').map((b) => b.getBoundingClientRect());
    const hits = (a: DOMRect, b: { left: number; top: number; right: number; bottom: number } | null) => !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    for (let i = 0; i < spots.length; i++) {
      swimBtn.style.right = spots[i]![0];
      swimBtn.style.bottom = spots[i]![1];
      const sb = swimBtn.getBoundingClientRect();
      if (!hits(sb, pb) && !others.some((o) => hits(sb, o))) {
        swimBtn.dataset.spot = String(i);
        return;
      }
    }
    swimBtn.style.right = spots[0]![0];
    swimBtn.style.bottom = spots[0]![1];
  }
  /** S-f1ed640: the child's horse on the map, and one button that always does something: call it (near) or walk to it (far). */
  let horseAct: { call: true } | { x: number; z: number } | null = null;
  function syncHorse(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number): void {
    // W53 (S-21f5c5c): adults see their horse too, with a smaller «Call my horse» (walking there by map is child-only)
    const h = !st.player.mounted ? st.horses.find((x) => x.tamed) : undefined;
    horseAct = null;
    if (h) {
      const p = st.player.position;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      ctx.font = '20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('🐴', X(h.x), Z(h.z) + 7);
      // W76 (S-401bcbb): readers and grown-ups see the horse's name under it (a toddler gets the 🐴 alone)
      const nm = opts.toddler?.() ? '' : horseName(horseIdentity(st, h), getLocale() === 'ru' ? 'ru' : 'en');
      if (nm) {
        ctx.save();
        ctx.font = '700 11px system-ui';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(246,236,210,.92)';
        const nb = textBox(ctx, nm, 0, 0);
        const at = placeLabelAt(X(h.x), Z(h.z) + 21, nb.x1 - nb.x0, nb.y1 - nb.y0, frameAvoid, 14); // clear of the names (e.g. «Camp»)
        ctx.strokeText(nm, at.x, at.y);
        ctx.fillStyle = '#4a3418';
        ctx.fillText(nm, at.x, at.y);
        frameAvoid.push(textBox(ctx, nm, at.x, at.y));
        ctx.restore();
      }
      canvas.dataset.horseName = nm; // W76 QA
      if (d > 12) {
        if (d <= bondCallMax(h) || !h.summoned) horseAct = { call: true }; // ==== LEAD ==== HORSE-2 4c: the whistle grows with the bond; a horse at home is always callable
        else if (mapWalkAllowed(st, p, h)) horseAct = { x: h.x, z: h.z };
      }
    }
    horseBtn.style.display = horseAct ? '' : 'none';
    // W53: the world switch («Family world v1» / «Big world») also sits bottom-left — the horse button rides above it
    const sw = [toV1, toV2].find((b) => b.style.display !== 'none' && b.isConnected);
    horseBtn.style.bottom = sw ? `${Math.round(18 + (sw.offsetHeight || 40))}px` : '10px';
    const small = !st.childMode;
    if (horseBtn.dataset.small !== (small ? '1' : '')) {
      horseBtn.dataset.small = small ? '1' : '';
      Object.assign(horseBtn.style, small ? { minHeight: '36px', padding: '5px 11px', font: '700 13px system-ui' } : { minHeight: '48px', padding: '8px 16px', font: '800 16px system-ui' });
    }
    horseBtn.dataset.act = horseAct ? ('call' in horseAct ? 'call' : 'walk') : '';
    horseBtn.textContent = horseAct && 'call' in horseAct ? L('🐴 Позвать лошадь', '🐴 Call my horse') : L('🐴 К лошади', '🐴 To my horse');
  }
  function drawWalk(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number): void {
    const wt = st.walkTarget;
    const wr = wt ? walkRoute(wt) : null;
    const wg = wr && wr.length > 1 ? wr[wr.length - 1]! : wt;
    canvas.dataset.walk = wg ? `${Math.round(wg.x)},${Math.round(wg.z)}` : '';
    if (!wg) return;
    if (wr && wr.length > 1) {
      ctx.strokeStyle = 'rgba(192,40,30,.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(X(st.player.position.x), Z(st.player.position.z));
      for (const q of wr) ctx.lineTo(X(q.x), Z(q.z));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const fx = X(wg.x);
    const fz = Z(wg.z);
    ctx.strokeStyle = '#4a3418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fz);
    ctx.lineTo(fx, fz - 18);
    ctx.stroke();
    ctx.fillStyle = '#e0402c';
    ctx.beginPath();
    ctx.moveTo(fx, fz - 18);
    ctx.lineTo(fx + 12, fz - 13);
    ctx.lineTo(fx, fz - 8);
    ctx.closePath();
    ctx.fill();
  }
  function drawMe(ctx: CanvasRenderingContext2D, st: Game['state'], X: (x: number) => number, Z: (z: number) => number, side: number, avoid: readonly MapBox[] = []): void {
    const me = st.player;
    const px = X(me.position.x);
    const pz = Z(me.position.z);
    zoomAt(px, pz); // W39
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(Math.PI - me.yaw);
    ctx.fillStyle = '#c0281e';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7a1610';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(side / 46)}px system-ui`;
    const you = L('Вы', 'You');
    const at = placeLabel(px, pz, ctx.measureText(you).width + 4, Math.round(side / 46) + 4, avoid); // W34: off the camp / village names
    canvas.dataset.you = `${Math.round(at.x - px)},${Math.round(at.y - pz)}`;
    ctx.fillText(you, at.x, at.y);
  }

  let pin: MapShowDetail | null = null;
  window.addEventListener(MAP_SHOW_EVENT, (e) => {
    const d = (e as CustomEvent<MapShowDetail>).detail;
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return; // S-fef2336: v1 shows the pin on its map too
    pin = { x: d.x, z: d.z, label: typeof d.label === 'string' ? d.label.slice(0, 60) : undefined, icon: typeof d.icon === 'string' ? d.icon.slice(0, 4) : undefined };
    api.open();
  });
  // MAP-REAL-21: the minimap's «🔧 N» chip → the map opens at the ×8 home step centred on that worn piece, its card shown
  window.addEventListener(MAP_REPAIR_EVENT, (e) => {
    const d = (e as CustomEvent<MapRepairDetail>).detail;
    const g = getGame();
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.z) || !g) return;
    const w = g.state.worldV === 2 ? getModel(g) : null;
    if (g.state.worldV === 2 && !w) return;
    cardMode = false;
    api.open();
    zoom = 8;
    const half = w ? closeViewFor(w).half : closeViewV1(g).half; // the home window's size for this world (sets closeView)
    closePan = { cx: d.x, cz: d.z, half };
    if (d.village) villageCard = { id: d.uid, until: performance.now() + 6000 }; // MAP-REAL-23: a damaged village building
    else buildCard = { uid: d.uid, until: performance.now() + 6000 };
    canvas.dataset.repairOpen = d.uid;
    syncZoomBtn();
    draw();
  });
  const api: MapV2 = {
    get isOpen() {
      return !layer.hidden;
    },
    open() {
      layer.hidden = false;
      layer.style.display = 'flex';
      const v2 = getGame().state.worldV === 2;
      const asMap = !cardMode || !!pin; // W23/W31: v1 opens on the v1 map too (its "big world v2" button shows the switch card); S-fef2336: a pin always
      canvas.style.display = asMap ? 'block' : 'none';
      title.style.display = asMap ? '' : 'none';
      zoomBtn.style.display = asMap ? '' : 'none'; // W39
      card.style.display = asMap ? 'none' : 'block';
      goBtn.style.display = 'none'; // W27: draw() shows it again for a child with a goal
      swimBtn.style.display = 'none'; // W64: draw() shows it again (v2, child)
      toV1.style.display = v2 && canSwitch() ? '' : 'none';
      toV1.textContent = L('↩ Наш мир v1', '↩ Family world v1');
      toV2.style.display = !v2 && asMap && !getGame().state.childMode && canSwitch() ? '' : 'none'; // W31
      toV2.textContent = L('🌍 Большой мир v2', '🌍 The big world v2');
      window.clearInterval(timer);
      if (!asMap) {
        renderCard();
        return;
      }
      popAsk = v2; // W76: a region completed since the last look pops once
      draw();
      timer = window.setInterval(draw, 250);
    },
    close() {
      zoom = 1; // W39: the map opens whole again
      closePan = null; // MAP-REAL-15
      syncMeBtn(); // MAP-REAL-16
      syncZoomBtn();
      cardMode = false; // W31
      pin = null; // WQ4 A7: a "Show on map" pin lasts until the map is closed
      layer.hidden = true;
      layer.style.display = 'none';
      window.clearInterval(timer);
    },
  };
  function renderCard(): void {
    card.innerHTML = `
      <div style="font:700 18px system-ui;margin:0 40px 8px 0">${L('Большой мир v2', 'The big world v2')}</div>
      <p style="margin:0 0 8px">${L(
        'Новый мир на всю карту: озеро, лес, луга, хребет и побережье, тропы между деревнями. Это отдельный новый мир.',
        'A new world over the whole map: lake, forest, meadows, ridge and coast, with trails between the villages. It is a separate new world.',
      )}</p>
      <p style="margin:0 0 14px;color:#2f6a2a"><b>${L(
        'Ваш мир v1 остаётся как есть: всё сохранено, вернуться можно с карты v2.',
        'Your v1 world stays as it is: everything is kept, you can come back from the v2 map.',
      )}</b></p>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" data-sw="cancel" style="min-height:44px;padding:8px 16px;border-radius:10px;border:2px solid #7a5a32;background:#f6ecd2;font:600 14px system-ui;color:#4a3418">${L('Отмена', 'Cancel')}</button>
        <button type="button" data-sw="go" id="mapV2Go" style="min-height:44px;padding:8px 16px;border-radius:10px;border:2px solid #2f6a2a;background:#5f9c4e;font:700 14px system-ui;color:#fff">${L('Открыть мир v2', 'Open world v2')}</button>
      </div>`;
  }
  card.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('[data-sw]') as HTMLElement | null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    if (b.dataset.sw === 'go') goWorld(2);
    else api.close();
  });
  zoomBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    zoom = zoom >= maxZoom() ? 1 : zoom * 2; // MAP-REAL-14: 1 → 2 → 4 on v2
    closePan = null; // MAP-REAL-15
    syncZoomBtn();
    draw();
  });
  toV2.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    cardMode = true; // W31: the map gives way to the switch card
    api.open();
  });
  toV1.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    goWorld(1);
  });
  close.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    api.close();
  });
  layer.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === layer) api.close();
  });
  // W22 (S-415d853): in child mode a tap on the map walks there (route along trails, around water); the map shows the
  // flag for a moment and closes so the child sees the walk. Adults keep the map as a map (no stray walks).
  let walkClose = 0;
  // MAP-REAL-15: on the ×4 close-up an adult slides the map with one finger: the canvas follows the finger (CSS translate)
  // and on release the window moves there and redraws (its relief is built for the new square); a child's tap still walks.
  let drag: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    const st = getGame()?.state;
    if (zoom < 4 || !closeView || !st || st.childMode) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    if (Math.hypot(drag.dx, drag.dy) > 6) canvas.style.transform = `translate(${drag.dx}px, ${drag.dy}px)`;
  });
  const endDrag = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    canvas.style.transform = '';
    const g0 = getGame();
    const w = g0.state.worldV === 2 ? getModel(g0) : null;
    if ((g0.state.worldV === 2 && !w) || !closeView || Math.hypot(d.dx, d.dy) <= 6) return;
    const r = canvas.getBoundingClientRect();
    const mPerPx = (2 * closeView.half) / Math.max(1, r.width);
    const b = w ? w.bounds : { minX: -800, maxX: 800, minZ: -800, maxZ: 800 }; // MAP-REAL-17: the family world's play square
    const h = closeView.half;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    closePan = { cx: Math.round(clamp(closeView.cx - d.dx * mPerPx, b.minX + h, b.maxX - h)), cz: Math.round(clamp(closeView.cz - d.dy * mPerPx, b.minZ + h, b.maxZ - h)), half: h };
    canvas.dataset.pan = `${closePan.cx},${closePan.cz}`;
    syncMeBtn();
    draw();
  };
  meBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closePan = null;
    canvas.dataset.pan = '';
    syncMeBtn();
    draw();
  });
  // MAP-REAL-16: two fingers pinch between the zoom steps (out = closer, in = wider); a pinch cancels a slide
  const fingers = new Map<number, { x: number; y: number }>();
  let pinch0 = 0;
  const stepZoom = (dir: 1 | -1): void => {
    const nz = dir > 0 ? Math.min(maxZoom(), zoom * 2) : Math.max(1, zoom / 2);
    if (nz === zoom) return;
    zoom = nz;
    closePan = null;
    canvas.dataset.pinch = String(zoom);
    syncZoomBtn();
    draw();
  };
  const spread = (): number => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  canvas.addEventListener('pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      pinch0 = spread() || -1;
      if (drag) { drag = null; canvas.style.transform = ''; }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size !== 2 || pinch0 <= 0) return;
    const r = spread() / pinch0;
    if (r > 1.35 || r < 0.74) {
      stepZoom(r > 1 ? 1 : -1);
      pinch0 = -1; // one step per pinch: lift and pinch again for the next
    }
  });
  const fingerUp = (e: PointerEvent): void => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinch0 = 0;
  };
  canvas.addEventListener('pointerup', fingerUp);
  canvas.addEventListener('pointercancel', fingerUp);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerdown', (e) => {
    const g = getGame();
    if (!g.state.childMode && g.state.worldV === 2 && lairCardTap(e, canvas)) { e.preventDefault(); e.stopPropagation(); draw(); return; } // ==== COMBAT ==== MAP-LAIRS-3 adult: lair card
    if (!g.state.childMode) { // MAP-REAL-30: pieces > village houses > carts > bridges, one table (map-taps.ts)
      const took = firstMapTap(zoom, { piece: () => pieceTapCard(e, g), house: () => houseTapCard(e), cart: () => caravanTapCard(e), bridge: () => bridgeTapCard(e, g) });
      if (took) { e.preventDefault(); if (took.stop) e.stopPropagation(); draw(); return; }
    }
    if (!g.state.childMode) return;
    // W73 (S-56477d6): a tap on a shortened dungeon name shows its full name for 2 s (no walk);
    // S-abd6077: the same for a shortened village name
    if (g.state.worldV === 2 && (shortDoorHits.length || shortVillageHits.length)) {
      const r0 = canvas.getBoundingClientRect();
      const s0 = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
      const hx = ((e.clientX - r0.left) * s0) / Math.max(1, r0.width);
      const hy = ((e.clientY - r0.top) * s0) / Math.max(1, r0.height);
      const near = (b: MapBox) => hx >= b.x0 - 4 && hx <= b.x1 + 4 && hy >= b.y0 - 4 && hy <= b.y1 + 4;
      const hit = shortDoorHits.find((h) => near(h.box));
      const vhit = hit ? null : shortVillageHits.find((h) => near(h.box));
      if (hit || vhit) {
        e.preventDefault();
        e.stopPropagation();
        if (hit) {
          fullUntil.set(hit.id, performance.now() + FULL_NAME_MS);
          canvas.dataset.doorFull = hit.id;
        } else {
          fullUntil.set(`village:${vhit!.id}`, performance.now() + FULL_NAME_MS);
          canvas.dataset.villageTap = vhit!.id;
        }
        draw();
        return;
      }
    }
    const w = g.state.worldV === 2 ? getModel(g) : null;
    if (g.state.worldV === 2 && !w) return;
    const r = canvas.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const px = ((e.clientX - r.left) * side) / Math.max(1, r.width);
    const py = ((e.clientY - r.top) * side) / Math.max(1, r.height);
    const me = g.state.player.position;
    const pal = companionAtTap(companionHits, px, py); // W50: a companion's badge → walk to stand beside them
    if (pal) canvas.dataset.companionTap = pal.id;
    // W75 (S-a98a8a2): a tap on a toddler 🐴 walks to that stable's gate (the badge sits beside the stable, not on it)
    const sh = pal ? null : stableHits.find((h) => Math.hypot(px - h.px, py - h.py) <= h.r);
    if (sh) canvas.dataset.stableTap = sh.id;
    if (sh && !opts.toddler?.()) {
      // W78 (S-d6cf770): a reader's tap shows the stable name card for 2 s (no walk), like a short village name
      stableCardUntil.set(sh.id, performance.now() + FULL_NAME_MS);
      e.preventDefault();
      draw();
      return;
    }
    // W81 (S-88da906): a tap on a 🎯 straw target walks to stand in front of it (the disc may be pushed off the village)
    const tg = pal || sh ? null : strawHits.find((h) => Math.hypot(px - h.px, py - h.py) <= h.r);
    if (tg) canvas.dataset.strawTap = `${Math.round(tg.to.x)},${Math.round(tg.to.z)}`;
    const lt = pal || sh || tg || !w ? null : lairTapTo(px, py, me); // ==== COMBAT ==== MAP-LAIRS-2: a lair mark → stand just outside its wake ring
    if (lt && mapWalkAllowed(g.state, me, lt)) { e.preventDefault(); e.stopPropagation(); startWalk(lt); return; } // ==== COMBAT ==== MAP-LAIRS-2
    const to = pal ? besideCompanion(pal, me.x, me.z) : sh ? sh.gate : tg ? tg.to : w ? (zoom >= 4 && closeView ? viewTapToWorld(closeView, side, px, py) : mapTapToWorld(w.bounds, side, px, py)) : viewTapToWorld(v1View ?? kidV1View(g), side, px, py); // W23: v1 too
    if (!to || !mapWalkAllowed(g.state, g.state.player.position, to)) return;
    e.preventDefault();
    e.stopPropagation();
    startWalk(to);
  });
  function startWalk(to: { x: number; z: number }): void {
    getGame().command({ type: 'walkTo', x: to.x, z: to.z });
    canvas.dataset.tap = `${Math.round(to.x)},${Math.round(to.z)}`;
    draw();
    window.clearTimeout(walkClose);
    walkClose = window.setTimeout(() => api.close(), 700);
  }
  horseBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!horseAct) return;
    if ('call' in horseAct) {
      getGame().command({ type: 'callHorse' });
      window.clearTimeout(walkClose);
      walkClose = window.setTimeout(() => api.close(), 700);
    } else startWalk(horseAct);
  });
  goBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (goGoal) startWalk(goGoal);
  });
  swimBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (swimTo) startWalk(swimTo); // W64
  });
  // A transparent button laid exactly over the minimap opens this map (W31: the v1 map too): always in v2, in v1 only for the host who may
  // switch worlds and not at a village (there the minimap's own tap opens the village panel). Only the round minimap
  // canvas takes taps (style.css); the square's corners stay with the look pad.
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.id = 'mapV2Open';
  opener.setAttribute('aria-label', L('Карта мира', 'World map'));
  Object.assign(opener.style, {
    position: 'fixed',
    zIndex: '4', // same stacking context as the minimap (3) and the look pad (2)
    pointerEvents: 'auto', // #hud is pointer-events:none
    background: 'transparent',
    border: '0',
    borderRadius: '50%',
    padding: '0',
    display: 'none',
    touchAction: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  (document.getElementById('minimapWrap')?.parentElement ?? root).append(opener);
  opener.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rep = chipTapAt(e.clientX, e.clientY); // MAP-REAL-21: on the minimap's «🔧 N» chip → open on the worn piece
    if (rep) { window.dispatchEvent(new CustomEvent<MapRepairDetail>(MAP_REPAIR_EVENT, { detail: rep })); return; }
    if (stopWayTapAt(e.clientX, e.clientY)) return; // MAP-REAL-40: the «🛒 ≈ N min» pill stops the cart way
    api.open();
  });
  const place = () => {
    const mm = document.getElementById('minimapWrap');
    const hud = document.getElementById('hud');
    const g = getGame();
    // v1: at the selected village the minimap's own tap opens the village panel (hud.ts, same 40 m rule), so yield to it
    const sv = g.state.worldV === 2 ? undefined : g.state.villages.find((x) => x.id === g.state.selectedVillageId);
    const atVillage = !!sv && Math.hypot(sv.center.x - g.state.player.position.x, sv.center.z - g.state.player.position.z) < 40;
    const show = !!mm && (g.state.worldV === 2 || !!g.state.childMode || (canSwitch() && !atVillage)) && !!hud?.classList.contains('playing') && !g.state.panel && layer.hidden;
    opener.style.display = show ? 'block' : 'none';
    if (!show || !mm) return;
    const r = mm.getBoundingClientRect();
    // W22: child mode hides the minimap (K5), so the child gets a visible map button under the top-right row
    const kidBtn = !!g.state.childMode && r.width < 4; // W23: v1 children too
    // W55 (S-b65212b): the child has no minimap — a tiny 🐴 on the 🗺️ button says the horse is far (the map shows where)
    const far = kidBtn && horseFar(g.state);
    const face = kidBtn ? (far ? 'far' : 'map') : '';
    if (opener.dataset.face !== face) {
      opener.dataset.face = face;
      opener.textContent = kidBtn ? '🗺️' : '';
      if (far) {
        const b = document.createElement('span');
        b.className = 'tf-map-horse-badge';
        b.textContent = '🐴';
        Object.assign(b.style, { position: 'absolute', right: '-6px', bottom: '-6px', width: '22px', height: '22px', borderRadius: '50%', background: '#fff8e1', border: '2px solid #6b4423', font: '13px/18px system-ui', textAlign: 'center', pointerEvents: 'none' } satisfies Partial<CSSStyleDeclaration>);
        opener.append(b);
      }
    }
    opener.dataset.kid = kidBtn ? '1' : '';
    if (kidBtn) {
      Object.assign(opener.style, { left: `${window.innerWidth - 60}px`, top: '58px', width: '48px', height: '48px', background: 'rgba(40,28,14,.72)', border: '2px solid #e6c98a', font: '24px system-ui', lineHeight: '44px' });
      return;
    }
    Object.assign(opener.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, background: 'transparent', border: '0' });
  };
  window.setInterval(place, 400);
  window.addEventListener('resize', place);
  place();
  return api;
}

function star(ctx: CanvasRenderingContext2D, x: number, z: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}
