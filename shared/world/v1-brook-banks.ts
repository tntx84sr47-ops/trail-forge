/**
 * WORLD W114 BROOK-BANKS — the pure part (no three.js, root-testable). Water draws trees: along a real brook the wood is
 * thicker and of other kinds than on the dry slopes (birches and willow scrub on the banks, tall wet-ground plants right at
 * the water). This places them along the W112 v1 brook: clumps on both banks a few metres from the water, more in the calm
 * reaches (wet flat ground) than in the rapids, none in a pond, on a footpath, on the family's builds, in the camp or in a
 * village. A few old trunks have fallen across the water. Also the test the forest uses to keep its own trees out of the
 * brook. Deterministic per seed; decorative (walk-through, nothing is cut or moved).
 */
import { hash01 } from './geom.ts';
import { brookDist, pondAt, type Brook } from './v1-brook.ts';
import type { P2, V1Path, V1Village } from './v1-paths.ts';

export const V1_BANKS = {
  /** A bank spot every this many metres, on each side. */
  everyM: 3.2,
  /** Distance from the water's edge: plants at near..near+plantBandM, bushes and trees in near..far (m). */
  nearM: 0.6,
  plantBandM: 1.6,
  bushNearM: 1.6,
  treeNearM: 2.6,
  farM: 7,
  /** Chances per spot in calm water (the rapids take rapidK of them: dry stony banks). */
  treeChance: 0.3,
  /** A tree spot holds a clump of 1..clumpMax trees (riverside trees grow in groups). */
  clumpMax: 3,
  bushChance: 0.34,
  plantChance: 0.42,
  rapidK: 0.55,
  /** Keep-clear (m): footpaths (from their edge), camp, villages (beyond radius), builds and farm plots. */
  pathClearM: 1.6,
  campClearM: 26,
  villageClearM: 4,
  builtClearM: 4,
  /** Fallen trunks: one per this much brook (rounded down), at most maxLogs a brook; spans need the brook at most this wide. */
  logEveryM: 85,
  maxLogs: 2,
  logMaxW: 1.9,
  /** The forest keeps its trees this far (m) from the water's edge (also out of ponds). */
  treeClearM: 1.4,
} as const;

export type BankKind = 'tree' | 'bush' | 'plant';
export interface BankPlant { kind: BankKind; x: number; z: number; /** scale (1 = template size) */ s: number; yaw: number; /** metres from the water's edge */ d: number }
export interface BrookLog { x: number; z: number; /** along the trunk (radians, atan2(dx, dz)) */ yaw: number; len: number; r: number; brookId: string }
export interface BankWorld {
  camp: P2;
  villages: readonly V1Village[];
  built: readonly P2[];
  paths: readonly V1Path[];
}
export interface BrookBanks { plants: BankPlant[]; logs: BrookLog[]; counts: Record<BankKind, number> }

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** Distance from (x, z) to the nearest footpath's edge (Infinity when none near). */
export function pathEdgeDist(paths: readonly V1Path[], x: number, z: number): number {
  let d = Infinity;
  for (const p of paths) {
    const pts = p.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!, b = pts[i + 1]!;
      if ((a.x - x > 12 && b.x - x > 12) || (x - a.x > 12 && x - b.x > 12) || (a.z - z > 12 && b.z - z > 12) || (z - a.z > 12 && z - b.z > 12)) continue;
      d = Math.min(d, segDist(x, z, a.x, a.z, b.x, b.z) - p.width / 2);
    }
  }
  return d;
}

function inPond(brooks: readonly Brook[], x: number, z: number, pad: number): boolean {
  for (const b of brooks) for (const pd of b.ponds) {
    if (Math.abs(pd.x - x) > 70 || Math.abs(pd.z - z) > 70) continue;
    if (pondAt({ ponds: [pd] } as Brook, x, z) || pondAt({ ponds: [pd] } as Brook, x + pad, z) || pondAt({ ponds: [pd] } as Brook, x - pad, z) ||
      pondAt({ ponds: [pd] } as Brook, x, z + pad) || pondAt({ ponds: [pd] } as Brook, x, z - pad)) return true;
  }
  return false;
}

/** Bounding boxes of the brooks (+ margin), so the forest's test is cheap away from the water. */
const boxes = new WeakMap<readonly Brook[], { x0: number; x1: number; z0: number; z1: number }[]>();
function boxesOf(brooks: readonly Brook[]): { x0: number; x1: number; z0: number; z1: number }[] {
  let b = boxes.get(brooks);
  if (b) return b;
  b = brooks.map((br) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of br.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    for (const pd of br.ponds) for (const q of pd.cells) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    const m = 8;
    return { x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m };
  });
  boxes.set(brooks, b);
  return b;
}

/** Would a forest tree at (x, z) stand in a brook or a pond (or with its trunk at the water's very edge)? */
export function treeInBrook(brooks: readonly Brook[], x: number, z: number): boolean {
  if (!brooks.length) return false;
  if (!boxesOf(brooks).some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1)) return false;
  return brookDist(brooks, x, z) < V1_BANKS.treeClearM || inPond(brooks, x, z, V1_BANKS.treeClearM);
}

/** Is (x, z) clear ground for bank plants (camp, villages, builds, footpaths, the lake shore line, ponds)? */
export function bankClear(w: BankWorld, brooks: readonly Brook[], x: number, z: number, heightAt: (x: number, z: number) => number, waterLevel: number): boolean {
  if (Math.hypot(x - w.camp.x, z - w.camp.z) < V1_BANKS.campClearM) return false;
  for (const v of w.villages) if (Math.hypot(x - v.x, z - v.z) < v.r + V1_BANKS.villageClearM) return false;
  for (const b of w.built) if (Math.abs(b.x - x) < V1_BANKS.builtClearM && Math.abs(b.z - z) < V1_BANKS.builtClearM && Math.hypot(b.x - x, b.z - z) < V1_BANKS.builtClearM) return false;
  if (pathEdgeDist(w.paths, x, z) < V1_BANKS.pathClearM) return false;
  if (heightAt(x, z) < waterLevel + 0.15) return false; // not in the lake / on its wet shore line
  if (inPond(brooks, x, z, 0.8)) return false;
  return true;
}

const cache = new WeakMap<readonly Brook[], BrookBanks>();

/** The bank wood of a world's brooks (cached per brook set). */
export function brookBanks(brooks: readonly Brook[], seed: number, w: BankWorld, heightAt: (x: number, z: number) => number, waterLevel: number): BrookBanks {
  const hit = cache.get(brooks);
  if (hit) return hit;
  const plants: BankPlant[] = [];
  const logs: BrookLog[] = [];
  const counts: Record<BankKind, number> = { tree: 0, bush: 0, plant: 0 };
  brooks.forEach((b, bi) => {
    const pts = b.pts;
    let q = 0;
    for (let sm = V1_BANKS.everyM * 0.5; sm < b.length - 1; sm += V1_BANKS.everyM, q++) {
      const i = Math.min(pts.length - 2, Math.round(sm / 1.5));
      const p = pts[i]!, nx = pts[i + 1]!;
      const tl = Math.hypot(nx.x - p.x, nx.z - p.z) || 1, tx = (nx.x - p.x) / tl, tz = (nx.z - p.z) / tl;
      const fast = p.slope >= 0.055;
      const k = fast ? V1_BANKS.rapidK : 1;
      for (const side of [-1, 1]) {
        const r1 = hash01(seed + 4101 + bi * 7 + (side > 0 ? 1 : 0), q), r2 = hash01(q * 5 + 3, seed + 77 + bi), r3 = hash01(seed + 913 + q, bi * 31 + side + 2);
        let kind: BankKind | null = null;
        if (r1 < V1_BANKS.treeChance * k) kind = 'tree';
        else if (r1 < (V1_BANKS.treeChance + V1_BANKS.bushChance) * k) kind = 'bush';
        else if (r2 < V1_BANKS.plantChance * k) kind = 'plant';
        if (!kind) continue;
        const near = kind === 'tree' ? V1_BANKS.treeNearM : kind === 'bush' ? V1_BANKS.bushNearM : V1_BANKS.nearM;
        const far = kind === 'plant' ? V1_BANKS.nearM + V1_BANKS.plantBandM : V1_BANKS.farM;
        const n = kind === 'tree' ? 1 + Math.floor(hash01(q + 404, seed + bi + side) * V1_BANKS.clumpMax) : 1;
        for (let m = 0; m < n; m++) {
          const rm = m ? hash01(seed + 61 * m + bi, q * 7 + side) : r3, rn = m ? hash01(q * 3 + m, seed + 19 + side) : r2;
          const d = near + (far - near) * rm * (kind === 'tree' ? rm : 1); // trees lean toward the water: more near the bank
          const off = side * (p.w / 2 + d);
          const along = (rn - 0.5) * V1_BANKS.everyM * (m ? 1.6 : 0.8);
          const x = p.x - tz * off + tx * along, z = p.z + tx * off + tz * along;
          if (!bankClear(w, brooks, x, z, heightAt, waterLevel)) continue;
          const edge = brookDist(brooks, x, z);
          if (edge < near - 0.3) continue; // a bend of the water came closer
          if (kind === 'tree' && plants.some((o) => o.kind === 'tree' && Math.abs(o.x - x) < 1.6 && Math.abs(o.z - z) < 1.6)) continue; // trunks apart
          const s = kind === 'tree' ? 0.8 + 0.6 * rn : kind === 'bush' ? 0.6 + 0.45 * r3 : 0.7 + 0.55 * r2;
          plants.push({ kind, x, z, s, yaw: hash01(q + 71 + m, seed + side) * 6.283, d: edge });
          counts[kind]++;
        }
      }
    }
    // fallen trunks across the water: at calm-ish, narrow reaches clear of crossings and ponds
    const want = Math.min(V1_BANKS.maxLogs, Math.floor(b.length / V1_BANKS.logEveryM));
    for (let t = 0, tries = 0; t < want && tries < 24; tries++) {
      const u = 0.2 + 0.6 * hash01(seed + 5501 + bi, tries);
      const i = Math.min(pts.length - 2, Math.max(1, Math.round((u * b.length) / 1.5)));
      const p = pts[i]!, nx = pts[i + 1]!;
      if (p.w > V1_BANKS.logMaxW || heightAt(p.x, p.z) < waterLevel + 0.1) continue;
      if (b.crossings.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 12)) continue;
      if (logs.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 25)) continue;
      const along = Math.atan2(nx.x - p.x, nx.z - p.z);
      const yaw = along + Math.PI / 2 + (hash01(tries + 3, seed + bi) - 0.5) * 0.7; // across, a little skew
      const len = p.w + 2.6 + 2.2 * hash01(seed + bi, tries + 11);
      const ex = Math.sin(yaw) * len / 2, ez = Math.cos(yaw) * len / 2;
      // both ends must rest on clear dry ground
      if (!bankClear(w, brooks, p.x + ex, p.z + ez, heightAt, waterLevel) || !bankClear(w, brooks, p.x - ex, p.z - ez, heightAt, waterLevel)) continue;
      if (brookDist(brooks, p.x + ex, p.z + ez) < 0.4 || brookDist(brooks, p.x - ex, p.z - ez) < 0.4) continue;
      logs.push({ x: p.x, z: p.z, yaw, len, r: 0.17 + 0.08 * hash01(tries, seed + 9), brookId: b.id });
      t++;
    }
  });
  const out = { plants, logs, counts };
  cache.set(brooks, out);
  return out;
}
