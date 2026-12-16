/**
 * WORLD W140 V1-GIANT-GLADE — the glade round each old giant (pure placement; the mesh is v1-giant-glade-mesh.ts). On the
 * family (v1) world each named wood's giant (W131) stands where its trail (W134) ends; beside that end lies a fallen-log
 * bench, its long side square to the view of the giant, so whoever sits there looks at the old tree; and a loose ring of
 * wildflower clumps grows round the giant's foot, leaving the way in from the trail open. The W138 visitor sits on the log
 * for part of the stay. ?glade=0 off.
 */
import type { GameState } from '@shared/types.ts';
import { v1Hearts, v1WoodTrails } from './v1-woodland.ts';

export const V1_GLADE = {
  /** the log: beside the trail's end (m to the side), its length and radius (m); the seat's top ≈ a villager stool's */
  sideM: 1.7,
  logL: 2.3,
  logR: 0.25,
  /** a sitter is this far in front of the log's axis (the figure's own stool then sits inside the log) */
  seatFwd: 0.12,
  /** flower clumps round the giant: how many, between these radii (m), none within this angle of the way in (rad) */
  flowers: 16,
  flowerIn: 2.0,
  flowerOut: 3.4,
  openRad: 0.55,
} as const;

export interface P2 { x: number; z: number }
export interface V1Glade {
  id: string;
  giant: P2;
  /** the trail's end (where a visitor stands) */
  stand: P2;
  /** the log: centre, its axis (unit), and where a sitter sits and the way they face (yaw, atan2(dx, dz) as the wayfarers) */
  log: P2;
  axis: P2;
  seat: P2;
  seatYaw: number;
  flowers: { x: number; z: number; s: number; hue: number }[];
}

export function v1GladeOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]glade=0/.test(location.search));
}

function rng(seed: number, s: string): () => number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x297a2d39) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

const memo: { trails: unknown; glades: V1Glade[] } = { trails: null, glades: [] };

export function v1Glades(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): V1Glade[] {
  if (!v1GladeOn()) return [];
  const trails = v1WoodTrails(st);
  if (memo.trails === trails) return memo.glades;
  const G = V1_GLADE;
  const out: V1Glade[] = [];
  for (const t of trails) {
    const h = v1Hearts.find((q) => `trail-${q.id}` === t.id);
    const stand = t.pts[t.pts.length - 1];
    if (!h || !stand) continue;
    const L = Math.hypot(h.x - stand.x, h.z - stand.z) || 1;
    const f = { x: (h.x - stand.x) / L, z: (h.z - stand.z) / L }; // from the trail's end toward the giant
    const r = rng(st.seed, h.id);
    const side = r() < 0.5 ? 1 : -1;
    // the log lies to one side of the trail's end, a little back, its axis across the view of the giant
    const n = { x: -f.z * side, z: f.x * side };
    const log = { x: stand.x + n.x * G.sideM - f.x * 0.6, z: stand.z + n.z * G.sideM - f.z * 0.6 };
    const toG = { x: h.x - log.x, z: h.z - log.z }, tl = Math.hypot(toG.x, toG.z) || 1;
    const face = { x: toG.x / tl, z: toG.z / tl };
    const axis = { x: -face.z, z: face.x };
    const seat = { x: log.x + face.x * G.seatFwd, z: log.z + face.z * G.seatFwd };
    // the flowers: round the foot, not on the way in (the angle the trail comes from) nor under the log
    const inAng = Math.atan2(stand.z - h.z, stand.x - h.x), logAng = Math.atan2(log.z - h.z, log.x - h.x);
    const flowers: V1Glade['flowers'] = [];
    for (let k = 0; k < G.flowers * 3 && flowers.length < G.flowers; k++) {
      const a = r() * Math.PI * 2, d = G.flowerIn + r() * (G.flowerOut - G.flowerIn), s = 0.7 + r() * 0.6, hue = r();
      const off = (b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      if (off(inAng) < G.openRad || off(logAng) < G.openRad * 0.7) continue;
      flowers.push({ x: h.x + Math.cos(a) * d, z: h.z + Math.sin(a) * d, s, hue });
    }
    out.push({ id: h.id, giant: { x: h.x, z: h.z }, stand: { x: stand.x, z: stand.z }, log, axis, seat, seatYaw: Math.atan2(face.x, face.z), flowers });
  }
  memo.trails = trails;
  memo.glades = out;
  return out;
}
