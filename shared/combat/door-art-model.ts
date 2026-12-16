/**
 * DUNGEON-DOORS (COMBAT, claude5) — pure layout of each dungeon door's dressing + its map card. No three.js, no DOM.
 *
 * ART-INT-2 stands the same broken doorway at all 8 dungeon doors. This says what waits inside, before the family steps
 * in. All of it is outside the door, on both sides of a clear lane (|side| ≥ LANE m); the doorway's wall stubs reach
 * ±4.2 m across, so the tall pieces flank the lane in front of them:
 * - Flooded Shrine: pale moon-plate tiles, moss mounds, dark water stains;
 * - Root Caves: thick roots arching out of the ground;
 * - Old Mines: two timber props with a cross-beam, a mine cart, ore spill;
 * - Mangrove Maze: reed bundles and grey stilts;
 * - Sunken Galleon: curved hull ribs, rope coils, a ship's bell on a post;
 * - Soot Fort: palisade stakes leaning out, a sooty banner on a pole;
 * - The Sink: dark drip stones and a pale light pool;
 * - Moon Glade: an arc of pale moonstones that glow faintly at night.
 * Deterministic (hash of the dungeon id): every family member sees the same door.
 */

export type DoorPropKind =
  | 'plate' | 'moss' | 'stain'
  | 'root'
  | 'post' | 'beam' | 'cart' | 'ore'
  | 'reed' | 'stilt'
  | 'rib' | 'rope' | 'bell'
  | 'stake' | 'banner'
  | 'drip' | 'pool'
  | 'moonstone'
  | 'torch' // DOOR-LIFE
  | 'flower'; // DOOR-LIFE: only at a cleared door

export interface DoorProp {
  k: DoorPropKind;
  x: number;
  z: number;
  /** Heading (rad, atan2(dx, dz) convention: 0 = +z). */
  yaw: number;
  /** Size factor (1 = the kind's base size). */
  s: number;
  /** Lean (rad) toward the outside of the door. */
  lean: number;
  /** 0..1 colour variation. */
  tone: number;
}

export interface DoorArt {
  id: string;
  /** DOOR-LIFE: wildflowers shown once the dungeon's keeper was finished. */
  flowers: DoorProp[];
  /** DOOR-LIFE: the two torch flames (world x, z; the flame sits TORCH_H above the ground). */
  torches: { x: number; z: number }[];
  /** The door, world m, and the outward direction. */
  x: number;
  z: number;
  ox: number;
  oz: number;
  props: DoorProp[];
}

/** Metres along the dungeon axis from the boss room to the door (dungeons.ts DOOR_AT). */
export const DOOR_ALONG = 70;
/** Half-width of the clear lane through the door. */
export const LANE = 1.4;
/** Built within this distance of the camera; hidden beyond. */
export const DOOR_ART_RANGE = 160;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic random stream. */
function rng(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Spot = [kind: DoorPropKind, side: number, out: number, s?: number, lean?: number, yawOff?: number];

/** Per dungeon: [kind, side m (right +), metres out from the door, size, lean, yaw offset from the outward heading]. */
const RECIPES: Record<string, Spot[]> = {
  flooded_shrine: [
    ['plate', -0.7, 2.2, 1], ['plate', 0.6, 3.6, 0.9], ['plate', -0.4, 5.1, 1.05],
    ['moss', -2.6, 1.4, 1.2], ['moss', 3.0, 2.2, 1], ['moss', -3.4, 4.2, 0.8], ['moss', 2.4, 5.4, 0.9],
    ['stain', 2.0, 0.8, 1.3], ['stain', -2.1, 3.0, 1.1], ['stain', 1.9, 4.6, 0.9],
  ],
  root_caves: [
    ['root', -2.2, 0.8, 1.2, 0.5, 0.3], ['root', 2.3, 1.0, 1.1, 0.5, -0.3], ['root', -3.4, 2.6, 0.9, 0.7, 0.9],
    ['root', 3.2, 3.0, 1, 0.6, -0.8], ['root', -2.0, 4.6, 0.7, 0.9, 1.4], ['root', 2.6, 5.4, 0.75, 0.8, -1.3],
    ['moss', -3.0, 1.2, 1], ['moss', 3.2, 1.4, 0.9],
  ],
  old_mines: [
    ['post', -2.0, 0.9, 1], ['post', 2.0, 0.9, 1], ['beam', 0, 0.9, 1],
    ['cart', 3.0, 3.2, 1, 0, 0.35], ['ore', 2.0, 4.6, 1], ['ore', 2.8, 5.2, 0.8], ['ore', -2.4, 3.4, 0.7], ['ore', -3.0, 2.2, 0.6],
  ],
  mangrove_maze: [
    ['reed', -2.0, 0.8, 1.1], ['reed', -2.8, 1.8, 0.9], ['reed', -2.2, 3.4, 1], ['reed', -3.4, 4.6, 0.85],
    ['reed', 2.1, 1.0, 1], ['reed', 3.0, 2.4, 1.1], ['reed', 2.4, 4.0, 0.9], ['reed', 3.5, 5.2, 0.8],
    ['stilt', -2.0, 2.4, 1, 0.08], ['stilt', 2.0, 2.8, 1.1, -0.06], ['stilt', -1.9, 5.0, 0.9, 0.1],
  ],
  sunken_galleon: [
    ['rib', -2.4, 1.0, 1.1], ['rib', -2.6, 2.6, 1.05], ['rib', -2.8, 4.2, 0.95], ['rib', -3.0, 5.8, 0.85],
    ['rope', 2.4, 1.6, 1], ['rope', 3.0, 3.6, 0.8], ['bell', 2.1, 0.8, 1],
  ],
  soot_fort: [
    ['stake', -1.8, 0.6, 1, 0.35], ['stake', -2.5, 0.9, 1.05, 0.35], ['stake', -3.2, 1.2, 0.95, 0.35], ['stake', -3.9, 1.5, 1, 0.35],
    ['stake', 1.8, 0.6, 1, 0.35], ['stake', 2.5, 0.9, 0.95, 0.35], ['stake', 3.2, 1.2, 1.05, 0.35], ['stake', 3.9, 1.5, 1, 0.35],
    ['banner', 2.2, 2.6, 1],
  ],
  the_sink: [
    ['drip', -2.0, 1.0, 1.1, 0.1], ['drip', -2.9, 2.2, 0.8, -0.1], ['drip', -2.2, 3.8, 0.95, 0.06],
    ['drip', 2.1, 1.2, 1, -0.08], ['drip', 3.0, 2.8, 0.85, 0.1], ['drip', 2.4, 4.4, 0.7, 0],
    ['pool', 0, 3.0, 1],
  ],
  moon_glade: [
    ['moonstone', -2.2, 0.8, 1], ['moonstone', -3.2, 2.4, 0.9], ['moonstone', -3.0, 4.4, 0.85], ['moonstone', -1.8, 6.0, 0.8],
    ['moonstone', 2.2, 0.8, 1], ['moonstone', 3.2, 2.4, 0.9], ['moonstone', 3.0, 4.4, 0.85], ['moonstone', 1.8, 6.0, 0.8],
  ],
};

/** Ground-level kinds may sit on the lane (flat: plates, stains, the light pool, the cross-beam overhead). */
const FLAT: ReadonlySet<DoorPropKind> = new Set(['plate', 'stain', 'pool', 'beam']);

export const DOOR_KINDS = Object.keys(RECIPES);

/** The dressing for one dungeon (boss room centre x, z; unit vector toward the door fx, fz). */
export function doorArt(d: { id: string; x: number; z: number; fx: number; fz: number }): DoorArt {
  const ox = d.fx;
  const oz = d.fz;
  const x = d.x + ox * DOOR_ALONG;
  const z = d.z + oz * DOOR_ALONG;
  // right of the outward line (toWorld's side axis): (fz, -fx)
  const rx = oz;
  const rz = -ox;
  const out: DoorProp[] = [];
  const r = rng(hash(d.id));
  const head = Math.atan2(ox, oz);
  for (const [k, side, along, s = 1, lean = 0, yo = 0] of RECIPES[d.id] ?? []) {
    const jx = (r() - 0.5) * 0.3;
    const jz = (r() - 0.5) * 0.3;
    let sd = side + jx;
    if (!FLAT.has(k) && Math.abs(sd) < LANE + 0.3) sd = Math.sign(sd || 1) * (LANE + 0.3);
    const a = along + jz;
    out.push({
      k,
      x: x + ox * a + rx * sd,
      z: z + oz * a + rz * sd,
      // things on the right mirror the ones on the left
      yaw: head + (sd >= 0 ? -yo : yo) + (r() - 0.5) * 0.25,
      s: s * (0.92 + r() * 0.16),
      lean: lean * (sd >= 0 ? 1 : -1),
      tone: r(),
    });
  }
  // DOOR-LIFE: two torches on posts flanking the lane just outside the doorway
  const torches: { x: number; z: number }[] = [];
  for (const sd of [-TORCH_SIDE, TORCH_SIDE]) {
    const tx = x + ox * TORCH_OUT + rx * sd;
    const tz = z + oz * TORCH_OUT + rz * sd;
    out.push({ k: 'torch', x: tx, z: tz, yaw: head, s: 1, lean: 0, tone: r() });
    torches.push({ x: tx, z: tz });
  }
  // DOOR-LIFE: wildflowers in the verge on both sides (shown at a cleared door)
  const flowers: DoorProp[] = [];
  for (let i = 0; i < FLOWERS; i++) {
    const side = (i % 2 ? 1 : -1) * (LANE + 0.6 + r() * 3.2);
    const a = 0.4 + r() * 6;
    flowers.push({ k: 'flower', x: x + ox * a + rx * side, z: z + oz * a + rz * side, yaw: r() * Math.PI * 2, s: 0.8 + r() * 0.5, lean: 0, tone: r() });
  }
  return { id: d.id, x, z, ox, oz, props: out, flowers, torches };
}

/** DOOR-LIFE: torch spots (m across the lane, m out of the doorway), flame height (m), flowers per cleared door. */
export const TORCH_SIDE = 2.7;
export const TORCH_OUT = 0.5;
export const TORCH_H = 2.05;
export const FLOWERS = 14;

export type TorchMode = 'off' | 'run' | 'welcome';

/** Torches burn while a run is on inside (anyone of the family); at night a cleared door keeps them lit as a welcome. */
export function torchMode(rec: { run?: boolean; wins?: number } | undefined, night: boolean): TorchMode {
  if (rec?.run) return 'run';
  if (night && (rec?.wins ?? 0) > 0) return 'welcome';
  return 'off';
}

/** Flame size 0.75..1.2 over time (two flames never in step): a sum of three unrelated sines. */
export function flicker(t: number, i: number): number {
  const v = Math.sin(t * 9.1 + i * 2.3) * 0.5 + Math.sin(t * 15.7 + i * 5.1) * 0.3 + Math.sin(t * 3.3 + i) * 0.2;
  return 0.975 + v * 0.225;
}

/** Distance across the lane (m) of a point from the door line, for tests. */
export function laneSide(a: DoorArt, x: number, z: number): number {
  return (x - a.x) * a.oz + (z - a.z) * -a.ox;
}

/** RU / EN dungeon names (the same as G133's map labels in full). */
export const DOOR_NAMES: Record<string, { ru: string; en: string; e: string }> = {
  flooded_shrine: { ru: 'Затопленный храм', en: 'Flooded Shrine', e: '💧' },
  root_caves: { ru: 'Корневые пещеры', en: 'Root Caves', e: '🌿' },
  old_mines: { ru: 'Старые шахты', en: 'Old Mines', e: '⛏️' },
  mangrove_maze: { ru: 'Мангровый лабиринт', en: 'Mangrove Maze', e: '🌾' },
  sunken_galleon: { ru: 'Затонувший галеон', en: 'Sunken Galleon', e: '⚓' },
  soot_fort: { ru: 'Форт Сажи', en: 'Soot Fort', e: '🚩' },
  the_sink: { ru: 'Провал', en: 'The Sink', e: '🕳️' },
  moon_glade: { ru: 'Лунная поляна', en: 'Moon Glade', e: '🌙' },
};

export type DoorState = 'new' | 'started' | 'running' | 'cleared';

/** Door state from its record: never entered / checkpoint saved / a run is on now / its boss finished (wins ≥ 1). */
export function doorState(rec: { room?: number; cp?: number; run?: boolean; wins?: number } | undefined): DoorState {
  if (!rec) return 'new';
  if (rec.run) return 'running';
  if ((rec.wins ?? 0) > 0) return 'cleared';
  return (rec.cp ?? 0) > 0 ? 'started' : 'new';
}

/**
 * Card lines (RU / EN, calm wording): name, state, the checkpoint («Saved at room 2 of 4»), rooms ahead.
 * `rooms` = the dungeon's room count, `hard` = Hardcore (finished = «beaten», else «calmed»).
 */
export function doorCardLines(id: string, rec: { room?: number; cp?: number; run?: boolean; wins?: number } | undefined, rooms: number, ru: boolean, hard = false): string[] {
  const n = DOOR_NAMES[id];
  const out = [n ? `${n.e} ${ru ? n.ru : n.en}` : id];
  const st = doorState(rec);
  const wins = rec?.wins ?? 0;
  if (wins > 0) out.push(ru ? `Хозяин ${hard ? 'побеждён' : 'успокоен'} ×${wins} ✓` : `Its keeper ${hard ? 'beaten' : 'calmed'} ×${wins} ✓`);
  if (st === 'running') out.push(ru ? `Идёт поход: комната ${(rec?.room ?? 0) + 1} из ${rooms}` : `A run is on: room ${(rec?.room ?? 0) + 1} of ${rooms}`);
  else if ((rec?.cp ?? 0) > 0) out.push(ru ? `Сохранено: комната ${(rec?.cp ?? 0) + 1} из ${rooms}` : `Saved at room ${(rec?.cp ?? 0) + 1} of ${rooms}`);
  else if (st === 'new') out.push(ru ? `Ещё не были · комнат: ${rooms}` : `Not explored yet · ${rooms} rooms`);
  else out.push(ru ? `Комнат: ${rooms} — можно снова` : `${rooms} rooms — open again`);
  return out;
}
