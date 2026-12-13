/**
 * GFX-GROUND — where the detailed ground is allowed, and where rocks, pebbles and reeds sit.
 * Pure: no three.js. The shader strings live here so a test can check the gate and the reserved-word rule
 * without compiling GLSL. Medium / high / ultra only; Low, battery saver and software GL stay on the old ground.
 */

export interface GroundQuery {
  heightAt(x: number, z: number): number;
  waterY: number;
  roadAt(x: number, z: number): { d: number; half: number; surface?: string } | null;
  riverAt(x: number, z: number): { d: number; half: number; depth: number; surface?: number } | null;
  camp?: { x: number; z: number };
  lake?: { x: number; z: number; radius: number };
  villages?: { x: number; z: number; r: number }[];
  /** River polylines, so a thin bank is not missed by the boulder grid. */
  rivers?: readonly { width: number; pts: readonly { x: number; z: number }[] }[];
  roads?: readonly { half: number; surface?: string; pts: readonly { x: number; z: number }[] }[];
}

export interface GroundCaps {
  boulders: number;
  pebbles: number;
  reeds: number;
  radius: number;
  step: number;
}

export interface GroundProp {
  kind: 'boulder' | 'pebble' | 'reed';
  x: number;
  y: number;
  z: number;
  yaw: number;
  sx: number;
  sy: number;
  sz: number;
  tilt: number;
}

export interface CamView {
  name: 'meadow' | 'road' | 'shore' | 'cliff';
  eye: [number, number, number];
  at: [number, number, number];
}

/** Same rule as main.ts `isSoftware`: ?gpu=1 is the phone path and is not treated as software. */
export function isSoftwareRenderer(renderer: string, ua: string, gpuFlag: boolean): boolean {
  if (gpuFlag) return false;
  return /swiftshader|llvmpipe|software/i.test(renderer) || ua.includes('HeadlessChrome');
}

export function terrainGroundOn(o: { quality: string; battery: boolean; software: boolean; off: boolean }): boolean {
  if (o.off || o.battery || o.software) return false;
  return o.quality === 'medium' || o.quality === 'high' || o.quality === 'ultra';
}

export function groundCaps(quality: string): GroundCaps {
  if (quality === 'ultra') return { boulders: 64, pebbles: 72, reeds: 36, radius: 74, step: 5.2 };
  if (quality === 'high') return { boulders: 44, pebbles: 52, reeds: 26, radius: 66, step: 5.6 };
  return { boulders: 26, pebbles: 32, reeds: 16, radius: 52, step: 6.4 };
}

export function groundHash(ix: number, iz: number, salt: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(salt | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function slopeAt(q: { heightAt(x: number, z: number): number }, x: number, z: number, step = 1.2): number {
  const dx = q.heightAt(x + step, z) - q.heightAt(x - step, z);
  const dz = q.heightAt(x, z + step) - q.heightAt(x, z - step);
  return Math.hypot(dx, dz) / (2 * step);
}

function inVillage(q: GroundQuery, x: number, z: number): boolean {
  const vs = q.villages;
  if (!vs) return false;
  for (const v of vs) if ((x - v.x) ** 2 + (z - v.z) ** 2 < v.r * v.r) return true;
  return false;
}

function onRoad(q: GroundQuery, x: number, z: number): boolean {
  const r = q.roadAt(x, z);
  return !!r && r.d < r.half + 0.4;
}

function riverBank(q: GroundQuery, x: number, z: number, y: number): boolean {
  const rv = q.riverAt(x, z);
  if (!rv || y < q.waterY + 0.05) return false;
  return rv.depth <= 0.08 && rv.d >= rv.half * 0.7 && rv.d <= rv.half + 2.6;
}

function lakeBank(q: GroundQuery, x: number, z: number, y: number, slope: number): boolean {
  const lake = q.lake;
  if (!lake || slope > 0.4) return false;
  const d = Math.hypot(x - lake.x, z - lake.z);
  return d > lake.radius - 5 && d < lake.radius + 9 && y > q.waterY + 0.1 && y < q.waterY + 1.4;
}

/** Points just up the bank, both sides, for the rivers that pass near the camera. */
export function bankSeeds(
  rivers: readonly { width: number; pts: readonly { x: number; z: number }[] }[],
  cx: number,
  cz: number,
  radius: number,
  cap = 90,
): { x: number; z: number }[] {
  const out: { x: number; z: number; d: number }[] = [];
  const reach = radius + 8;
  for (const river of rivers) {
    const off = river.width / 2 + 1.05;
    const pts = river.pts;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      if ((a.x - cx) ** 2 + (a.z - cz) ** 2 > (reach + 40) ** 2 && (b.x - cx) ** 2 + (b.z - cz) ** 2 > (reach + 40) ** 2) continue;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const len = Math.hypot(abx, abz) || 1;
      const nx = -abz / len;
      const nz = abx / len;
      const steps = Math.max(1, Math.round(len / 1.5));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a.x + abx * t;
        const z = a.z + abz * t;
        const d = (x - cx) ** 2 + (z - cz) ** 2;
        if (d > reach * reach) continue;
        out.push({ x: x + nx * off, z: z + nz * off, d });
        out.push({ x: x - nx * off, z: z - nz * off, d });
      }
    }
  }
  out.sort((p, q) => p.d - q.d);
  return out.slice(0, cap).map(({ x, z }) => ({ x, z }));
}

function pushBoulder(out: GroundProp[], q: GroundQuery, x: number, z: number, h: number, slope: number, cap: number): void {
  if (out.length >= cap || slope < 0.3 || onRoad(q, x, z) || inVillage(q, x, z)) return;
  const y = q.heightAt(x, z);
  if (y < q.waterY + 0.35) return;
  const rv = q.riverAt(x, z);
  if (rv && rv.depth > 0.05) return;
  const big = slope > 0.55 && h > 0.45;
  const s = big ? 1.6 + h * 1.7 : 0.7 + h * 0.9;
  out.push({
    kind: 'boulder',
    x,
    y: y - s * 0.22,
    z,
    yaw: h * Math.PI * 2,
    sx: s * (0.85 + groundHash(Math.floor(x), Math.floor(z), 15) * 0.4),
    sy: s * (0.55 + (big ? 0.35 : 0.15) + groundHash(Math.floor(x), Math.floor(z), 16) * 0.25),
    sz: s * (0.8 + groundHash(Math.floor(x), Math.floor(z), 17) * 0.45),
    tilt: (h - 0.5) * 0.45,
  });
}

function pushShore(pebbles: GroundProp[], reeds: GroundProp[], q: GroundQuery, x: number, z: number, h: number, caps: GroundCaps, allowReed: boolean): void {
  const y = q.heightAt(x, z);
  if (y < q.waterY + 0.06 || onRoad(q, x, z)) return;
  const slope = slopeAt(q, x, z, 1);
  const bank = riverBank(q, x, z, y);
  const lake = lakeBank(q, x, z, y, slope);
  if (!bank && !lake) return;
  if (pebbles.length < caps.pebbles && h > 0.78) {
    const s = 0.28 + h * 0.45;
    pebbles.push({
      kind: 'pebble',
      x,
      y: y - s * 0.25,
      z,
      yaw: h * 6.28,
      sx: s * (1.2 + h * 0.6),
      sy: s * 0.45,
      sz: s * (0.9 + h * 0.4),
      tilt: (h - 0.5) * 0.35,
    });
  }
  const rvHere = q.riverAt(x, z);
  const surface = rvHere?.surface ?? q.waterY;
  const depth = rvHere?.depth ?? 0;
  // Feet stay on the bank. A stem whose base is under the river surface, or in water deeper than a hand, is not placed.
  if (allowReed && bank && depth <= 0.1 && y > surface + 0.08 && y < surface + 1.5 && reeds.length < caps.reeds && h > 0.35) {
    const s = 0.75 + h * 0.55;
    reeds.push({
      kind: 'reed',
      x,
      y,
      z,
      yaw: h * 6.28,
      sx: 0.85 + h * 0.4,
      sy: s,
      sz: 0.85 + h * 0.3,
      tilt: (h - 0.5) * 0.25,
    });
  }
}

/** Boulders on steep ground, pebbles on banks, reeds only on river banks (the lake already has its own reed beds). */
export function planGroundProps(q: GroundQuery, cx: number, cz: number, caps: GroundCaps, salt = 1): GroundProp[] {
  const boulders: GroundProp[] = [];
  const pebbles: GroundProp[] = [];
  const reeds: GroundProp[] = [];
  const step = caps.step;
  const r2 = caps.radius * caps.radius;
  const i0 = Math.floor((cx - caps.radius) / step);
  const i1 = Math.ceil((cx + caps.radius) / step);
  const j0 = Math.floor((cz - caps.radius) / step);
  const j1 = Math.ceil((cz + caps.radius) / step);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const h = groundHash(i, j, salt);
      if (h < 0.38) continue;
      const jx = (groundHash(i, j, salt + 3) - 0.5) * step * 0.85;
      const jz = (groundHash(i, j, salt + 4) - 0.5) * step * 0.85;
      const x = i * step + jx;
      const z = j * step + jz;
      if ((x - cx) ** 2 + (z - cz) ** 2 > r2) continue;
      const slope = slopeAt(q, x, z);
      pushBoulder(boulders, q, x, z, h, slope, caps.boulders);
      if (boulders.length >= caps.boulders && pebbles.length >= caps.pebbles && reeds.length >= caps.reeds) break;
    }
  }
  const seeds = bankSeeds(q.rivers ?? [], cx, cz, caps.radius, 90);
  for (let n = 0; n < seeds.length; n++) {
    const s = seeds[n]!;
    const near = (s.x - cx) ** 2 + (s.z - cz) ** 2 < 22 * 22;
    pushShore(pebbles, reeds, q, s.x, s.z, near ? 0.95 : groundHash(n, 1, salt + 20), caps, true);
  }
  const lake = q.lake;
  if (lake && Math.hypot(cx - lake.x, cz - lake.z) < lake.radius + caps.radius) {
    for (let k = 0; k < 28 && pebbles.length < caps.pebbles; k++) {
      const a = groundHash(k, 7, salt + 30) * Math.PI * 2;
      const x = lake.x + Math.cos(a) * (lake.radius + 1.2);
      const z = lake.z + Math.sin(a) * (lake.radius + 1.2);
      if ((x - cx) ** 2 + (z - cz) ** 2 > r2) continue;
      pushShore(pebbles, reeds, q, x, z, groundHash(k, 8, salt + 31), caps, false);
    }
  }
  return [...boulders, ...pebbles, ...reeds];
}

const DIRT_ROAD = new Set(['packed_earth', 'gravel', 'grass', 'roots', 'sand']);

function nearestRoad(q: GroundQuery, camp: { x: number; z: number }): { x: number; z: number; tx: number; tz: number } | null {
  const roads = q.roads;
  if (!roads?.length) return null;
  let best: { x: number; z: number; tx: number; tz: number; d: number; dirt: boolean; open: boolean } | null = null;
  for (const road of roads) {
    if (road.surface === 'bridge' || road.surface === 'bridge_or_ferry' || road.surface === 'boardwalk') continue;
    const dirt = !road.surface || DIRT_ROAD.has(road.surface);
    const pts = road.pts;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const len = Math.hypot(abx, abz) || 1;
      const steps = Math.max(1, Math.round(len / 8));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a.x + abx * t;
        const z = a.z + abz * t;
        const d = (x - camp.x) ** 2 + (z - camp.z) ** 2;
        const open = d > 50 * 50 && d < 220 * 220;
        if (!best || (dirt && !best.dirt) || (dirt === best.dirt && open && !best.open) || (dirt === best.dirt && open === best.open && d < best.d)) {
          best = { x, z, tx: abx / len, tz: abz / len, d, dirt, open };
        }
      }
    }
  }
  return best;
}

function nearestBank(q: GroundQuery, camp: { x: number; z: number }): { x: number; z: number; lx: number; lz: number } | null {
  const seeds = bankSeeds(q.rivers ?? [], camp.x, camp.z, 700, 240);
  let best: { x: number; z: number; d: number } | null = null;
  for (const s of seeds) {
    const y = q.heightAt(s.x, s.z);
    if (!riverBank(q, s.x, s.z, y)) continue;
    const d = (s.x - camp.x) ** 2 + (s.z - camp.z) ** 2;
    if (!best || d < best.d) best = { x: s.x, z: s.z, d };
  }
  if (!best) return null;
  const c = q.riverAt(best.x, best.z);
  const cx = q.riverAt(best.x + 1.4, best.z);
  const cz = q.riverAt(best.x, best.z + 1.4);
  let lx = 0;
  let lz = 1;
  if (c && cx && cz) {
    const gx = cx.d - c.d;
    const gz = cz.d - c.d;
    const gl = Math.hypot(gx, gz) || 1;
    lx = -gx / gl;
    lz = -gz / gl;
  }
  return { x: best.x, z: best.z, lx, lz };
}

function steepest(q: GroundQuery, camp: { x: number; z: number }): { x: number; z: number } {
  let best = { x: camp.x + 30, z: camp.z, s: 0 };
  for (let j = -16; j <= 16; j++) {
    for (let i = -16; i <= 16; i++) {
      const x = camp.x + i * 40;
      const z = camp.z + j * 40;
      const s = slopeAt(q, x, z, 3);
      if (s > best.s) best = { x, z, s };
    }
  }
  let fine = best;
  for (let j = -4; j <= 4; j++) {
    for (let i = -4; i <= 4; i++) {
      const x = best.x + i * 6;
      const z = best.z + j * 6;
      const s = slopeAt(q, x, z, 1.5);
      if (s > fine.s) fine = { x, z, s };
    }
  }
  return fine;
}

function stand(q: GroundQuery, x: number, z: number, lift: number): [number, number, number] {
  return [x, q.heightAt(x, z) + lift, z];
}

/** Four fixed cameras: meadow floor, a worn road, a river bank, a steep face. Same world → same cameras. */
export function pickGroundViews(q: GroundQuery): CamView[] {
  const camp = q.camp ?? { x: 0, z: 0 };
  const cy = q.heightAt(camp.x, camp.z);
  const meadow: CamView = {
    name: 'meadow',
    eye: stand(q, camp.x + 4.5, camp.z + 2.2, 3.6),
    at: [camp.x - 0.4, cy + 0.05, camp.z - 2.2],
  };
  const roadHit = nearestRoad(q, camp);
  const road: CamView = roadHit
    ? {
        name: 'road',
        eye: stand(q, roadHit.x - roadHit.tx * 5.5 + roadHit.tz * 1.15, roadHit.z - roadHit.tz * 5.5 - roadHit.tx * 1.15, 1.6),
        at: [roadHit.x + roadHit.tx * 5, q.heightAt(roadHit.x + roadHit.tx * 5, roadHit.z + roadHit.tz * 5) + 0.02, roadHit.z + roadHit.tz * 5],
      }
    : {
        name: 'road',
        eye: stand(q, camp.x + 4, camp.z - 2, 1.5),
        at: [camp.x - 6, cy + 0.1, camp.z + 8],
      };
  const bank = nearestBank(q, camp);
  let shore: CamView;
  if (bank) {
    shore = {
      name: 'shore',
      eye: stand(q, bank.x - bank.lx * 3.4, bank.z - bank.lz * 3.4, 1.7),
      at: [bank.x + bank.lx * 1.4, q.heightAt(bank.x, bank.z) + 0.08, bank.z + bank.lz * 1.4],
    };
  } else if (q.lake) {
    const lake = q.lake;
    const x = lake.x + lake.radius + 1.5;
    const z = lake.z;
    shore = {
      name: 'shore',
      eye: stand(q, x + 5, z + 2, 1.4),
      at: [lake.x + lake.radius - 2, q.waterY + 0.1, z],
    };
  } else {
    shore = { name: 'shore', eye: stand(q, camp.x, camp.z + 12, 1.4), at: [camp.x, cy + 0.1, camp.z + 4] };
  }
  const face = steepest(q, camp);
  const gx = q.heightAt(face.x + 2, face.z) - q.heightAt(face.x - 2, face.z);
  const gz = q.heightAt(face.x, face.z + 2) - q.heightAt(face.x, face.z - 2);
  const gl = Math.hypot(gx, gz) || 1;
  const dx = -gx / gl;
  const dz = -gz / gl;
  const cliff: CamView = {
    name: 'cliff',
    eye: stand(q, face.x + dx * 4.2, face.z + dz * 4.2, 1.7),
    at: [face.x, q.heightAt(face.x, face.z) + 1.1, face.z],
  };
  return [meadow, road, shore, cliff];
}

/** Reeds are a stand you can walk up to, not a second meadow of grass. */
export const REED_M = 40;

/** Near boulder LOD (the 2000-tri mesh). A boulder you can still read as a stone, not a horizon speck. */
export const ROCK_NEAR_M = 28;

export interface RoadRut {
  x: number;
  z: number;
  tx: number;
  tz: number;
  px: number;
  pz: number;
}

/** Centreline samples of dirt roads near the camera, with a unit tangent and a unit perpendicular. */
export function roadRuts(
  roads: readonly { half?: number; surface?: string; pts: readonly { x: number; z: number }[] }[] | undefined,
  cx: number,
  cz: number,
  radius = 34,
  step = 1.35,
): RoadRut[] {
  const out: RoadRut[] = [];
  for (const road of roads ?? []) {
    if (road.surface === 'bridge' || road.surface === 'bridge_or_ferry' || road.surface === 'boardwalk') continue;
    const pts = road.pts;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const len = Math.hypot(abx, abz) || 1;
      const tx = abx / len;
      const tz = abz / len;
      const n = Math.max(1, Math.round(len / step));
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        const x = a.x + abx * t;
        const z = a.z + abz * t;
        if ((x - cx) ** 2 + (z - cz) ** 2 > radius * radius) continue;
        out.push({ x, z, tx, tz, px: -tz, pz: tx });
      }
    }
  }
  out.sort((a, b) => (a.x - cx) ** 2 + (a.z - cz) ** 2 - ((b.x - cx) ** 2 + (b.z - cz) ** 2));
  return out.slice(0, 28);
}

/**
 * At the home camp the third-person view is over the draw governor's 146 cap, mostly because small props
 * each cast a shadow. Keep the sun on the family, the tent, the trees and a horse. Everything else drops
 * its shadow while the player is at camp. Names are the mesh plus its parents, joined.
 */
/** True when (x, z) lies in a wheel groove: about 0.52 m either side of a dirt-road centreline, not the crown. */
export function inWheelTrack(samples: readonly { x: number; z: number; tx: number; tz: number; px: number; pz: number }[], x: number, z: number, reach = 0.26): boolean {
  for (const s of samples) {
    const dx = x - s.x;
    const dz = z - s.z;
    const along = dx * s.tx + dz * s.tz;
    if (along < -1.3 || along > 1.3) continue;
    const across = Math.abs(dx * s.px + dz * s.pz);
    if (Math.abs(across - 0.52) < reach) return true;
  }
  return false;
}

export interface Shelf {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Several geometric shelves on steep ground near the camera. The terrain grid is 4 m, so one displaced
 * vertex is a single step; these are extra meshes, one per stratum, only where the slope is actually steep.
 */
export function planShelves(q: { heightAt(x: number, z: number): number; waterY?: number }, cx: number, cz: number, radius = 14): Shelf[] {
  const out: Shelf[] = [];
  const step = 3.2;
  const water = q.waterY ?? -1e9;
  const n = Math.ceil(radius / step);
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const x = cx + i * step;
      const z = cz + j * step;
      if ((x - cx) ** 2 + (z - cz) ** 2 > radius * radius) continue;
      if (slopeAt(q, x, z, 1.2) < 0.72) continue;
      const y = q.heightAt(x, z);
      if (y < water + 1.8) continue;
      const gx = q.heightAt(x + 1.2, z) - q.heightAt(x - 1.2, z);
      const gz = q.heightAt(x, z + 1.2) - q.heightAt(x, z - 1.2);
      const gl = Math.hypot(gx, gz) || 1;
      const px = -gx / gl;
      const pz = -gz / gl;
      // Local +Z of the ledge points downhill, so the box bites the face and the lip sticks out.
      const yaw = Math.atan2(px, pz);
      out.push({ x, y, z, yaw });
      if (out.length >= 36) return out;
    }
  }
  return out;
}

export function campKeepsShadow(names: string): boolean {
  if (/resource-node|undergrowth|habitat|reed|grass|bush|fern|flower|signpost|glb-rocks|tf-ground|tf-terrain-ground/.test(names)) return false;
  return /char-|hero-|tent-|trees|tree-|horse/.test(names);
}

/**
 * Vertex displacement. The big shelves stay geometric, but only on a steep face and only within ~36 m,
 * so a long gentle hill is not terraced. Finer ledges are a normal and a parallax shift in the fragment
 * shader: the near grid is 4 m and cannot hold them. No road texture read here.
 */
export const GROUND_VERT = `
if (uTfGround > 0.5) {
  float tgNear = 1.0 - smoothstep(4.0, 36.0, length(position.xz - cameraPosition.xz));
  float tgSteep = smoothstep(0.16, 0.28, 1.0 - normal.y) * tgNear;
  if (tgSteep > 0.04) {
    float tgBand = position.y * 1.6 + sin(position.x * 0.05 + position.z * 0.04) * 0.2;
    float tgF = fract(tgBand);
    float tgLedge = smoothstep(0.0, 0.14, tgF) * (1.0 - smoothstep(0.14, 0.38, tgF));
    vec3 tgOut = vec3(normal.x, 0.0, normal.z);
    float tgLen = length(tgOut);
    if (tgLen > 0.2) tgOut /= tgLen;
    transformed += tgOut * (tgLedge - 0.18) * 2.1 * tgSteep;
  }
}
`;

/**
 * Fragment detail. Meadow pixels stay ALU (nLow / nMid already computed). A steep face always gets
 * strata colour. Within 36 m that colour is a parallax-shifted triplanar rock. Past 36 m one rock tap
 * continues the same layers, so a distant cliff does not go smooth. Roads get two wide wheel grooves,
 * a lighter crown, shoulder pebbles and a ragged grass-to-dirt edge. Footpaths get heel stamps.
 */
export const GROUND_FRAG = `
if (uTfGround > 0.5) {
  float tgCliff = smoothstep(0.16, 0.34, 1.0 - nn.y);
  float tgSoil = smoothstep(0.10, 0.28, 1.0 - nn.y) * (1.0 - tgCliff);
  float tgDist = length(vTfPos.xz - cameraPosition.xz);
  float tgNear = 1.0 - smoothstep(8.0, 36.0, tgDist);
  float tgFarCliff = smoothstep(30.0, 48.0, tgDist) * (1.0 - smoothstep(110.0, 180.0, tgDist));
  float tgAbove = vTfPos.y - uWaterY;
  float tgMoist = (1.0 - smoothstep(0.02, 1.5, tgAbove)) * (1.0 - tgCliff);
  float tgBand = vTfPos.y * 2.15;
  float tgFine = fract(vTfPos.y * 6.6);
  float tgLayer = mod(floor(tgBand), 3.0);
  vec3 tgTone = tgLayer < 0.5 ? vec3(0.26, 0.24, 0.22) : (tgLayer < 1.5 ? vec3(0.74, 0.58, 0.38) : vec3(0.60, 0.58, 0.54));
  float tgSeam = smoothstep(0.02, 0.14, fract(tgBand));
  float tgLip = smoothstep(0.0, 0.07, tgFine) * (1.0 - smoothstep(0.07, 0.26, tgFine));
  float tgHG = nLow * 0.65 + (1.0 - tgSoil) * 0.55 + (1.0 - tgCliff) * 0.35;
  float tgHD = nMid * 0.25 + tgSoil * 0.95 + pathK * 0.55;
  float tgHS = tgMoist * 0.9 + (1.0 - smoothstep(0.15, 1.4, tgAbove)) * (1.0 - tgCliff) * 0.4;
  float tgHR = tgCliff * 1.2 + tgLip * 0.35;
  float tgCut = max(max(tgHG, tgHD), max(tgHS, tgHR)) - 0.16;
  float tgWG = max(tgHG - tgCut, 0.0);
  float tgWD = max(tgHD - tgCut, 0.0);
  float tgWS = max(tgHS - tgCut, 0.0);
  float tgWR = max(tgHR - tgCut, 0.0);
  float tgWSum = tgWG + tgWD + tgWS + tgWR + 0.001;
  vec3 tgGrassC = col * (0.92 + 0.16 * nLow);
  vec3 tgDirtC = vec3(0.40, 0.30, 0.18) * (0.82 + 0.36 * nMid);
  vec3 tgSandC = vec3(0.64, 0.54, 0.34) * (0.88 + 0.2 * nLow);
  vec3 tgRockC = tgTone * (0.72 + 0.4 * tgSeam + 0.2 * tgLip);
  col = (tgGrassC * tgWG + tgDirtC * tgWD + tgSandC * tgWS + tgRockC * tgWR) / tgWSum;
  if (tgCliff > 0.22 && tgNear > 0.15) {
    vec3 tgWn = abs(nn);
    tgWn *= tgWn;
    tgWn /= tgWn.x + tgWn.y + tgWn.z;
    vec3 tgView = normalize(cameraPosition - vTfPos);
    vec3 tgParallax = vTfPos + tgView * (tgLip - 0.35) * 0.32;
    vec3 tgTri = texture2D(uRock, tgParallax.zy / 2.4).rgb * tgWn.x
      + texture2D(uRock, tgParallax.xz / 3.1).rgb * tgWn.y
      + texture2D(uRock, tgParallax.xy / 2.4).rgb * tgWn.z;
    col = mix(col, tgTri * tgTone * (0.66 + 0.5 * tgSeam + 0.28 * tgLip), tgCliff);
  } else if (tgCliff > 0.4 && tgFarCliff > 0.2) {
    vec3 tgFarTex = abs(nn.x) > abs(nn.z)
      ? texture2D(uRock, vTfPos.zy / 3.4).rgb
      : texture2D(uRock, vTfPos.xy / 3.4).rgb;
    col = mix(col, tgFarTex * tgTone * (0.7 + 0.4 * tgSeam), tgCliff * 0.8);
  }
  #ifdef TF_W2
  tgMoist = max(tgMoist, (1.0 - smoothstep(0.0, 7.0, riverE)) * (1.0 - tgCliff));
  #endif
  col = mix(col, vec3(0.28, 0.20, 0.13), smoothstep(0.12, 0.8, tgMoist) * 0.82);
  tfWetK = max(tfWetK, tgMoist * 0.82);
  #ifdef TF_W2
  float tgShore = smoothstep(0.08, 0.45, riverE) * (1.0 - smoothstep(1.8, 4.2, riverE));
  #else
  float tgShore = smoothstep(0.06, 0.22, tgAbove) * (1.0 - smoothstep(0.75, 1.55, tgAbove));
  #endif
  if (tgShore > 0.4 && tgNear > 0.15) {
    vec2 tgCell = floor(wp / 0.42);
    vec2 tgF = fract(wp / 0.42) - 0.5;
    float tgH = tfHash(tgCell);
    vec2 tgOff = tgF - (vec2(tfHash(tgCell + 1.7), tfHash(tgCell + 9.2)) - 0.5) * 0.55;
    float tgRad = 0.09 + 0.1 * tgH;
    float tgPeb = smoothstep(tgRad, tgRad * 0.45, length(tgOff * vec2(1.2, 0.75 + 0.35 * tgH))) * step(0.84, tgH);
    vec3 tgPebC = mix(vec3(0.26, 0.23, 0.20), vec3(0.48, 0.44, 0.38), tfHash(tgCell + 4.4));
    col = mix(col, tgPebC, tgPeb * tgShore);
  }
  if (pathK > 0.2) {
    float tgEdge = smoothstep(0.2, 0.9, pathK);
    col = mix(col, col * vec3(0.62, 0.5, 0.34), tgEdge * (0.35 + 0.4 * nMid));
    vec2 tgFootCell = floor(wp / 0.72);
    vec2 tgFootF = fract(wp / 0.72) - vec2(0.5, 0.32);
    float tgFoot = smoothstep(0.2, 0.05, length(tgFootF * vec2(1.7, 0.85))) * step(0.58, tfHash(tgFootCell));
    col *= 1.0 - tgFoot * pathK * 0.42;
  }
  #ifdef TF_W2
  if (roadE < 3.4 && !(roadSid > 5.5 && roadSid < 8.5)) {
    float tgIn = 1.0 - smoothstep(-0.15, 0.65, roadE);
    float tgSh = smoothstep(0.2, 0.85, roadE) * (1.0 - smoothstep(0.85, 2.6, roadE));
    float tgWob = (nMid - 0.5) * 0.16;
    float tgWheel = smoothstep(0.34, 0.04, abs(roadE + 0.55 + tgWob)) + smoothstep(0.34, 0.04, abs(roadE + 1.2 - tgWob));
    float tgCrown = smoothstep(0.26, 0.02, abs(roadE + 0.88));
    col *= mix(1.0, 0.5, tgIn * 0.9);
    col *= mix(1.0, 0.58, clamp(tgWheel, 0.0, 1.0) * max(tgIn, 0.35));
    col = mix(col, col * vec3(1.18, 1.12, 1.04), tgCrown * tgIn * 0.55);
    col = mix(col, vec3(0.42, 0.32, 0.2), tgSh * (0.4 + 0.45 * smoothstep(0.3, 0.75, nMid)) * (1.0 - tgCliff));
    if (tgSh > 0.4 && tgNear > 0.12) {
      vec2 tgPc = floor(wp / 0.36);
      vec2 tgPf = fract(wp / 0.36) - 0.5;
      float tgPh = tfHash(tgPc);
      float tgStone = smoothstep(0.16, 0.05, length(tgPf * vec2(1.3, 0.85))) * step(0.8, tgPh);
      col = mix(col, mix(vec3(0.32, 0.28, 0.24), vec3(0.55, 0.5, 0.42), tfHash(tgPc + 2.2)), tgStone * tgSh);
    }
  }
  #endif
}
`;

/**
 * Rock relief in the lighting. A fine groove runs on every steep face, including past 36 m.
 * The coarser groove is only near the camera, where the mesh itself is also stepped.
 */
export const GROUND_NORM = `
if (uTfGround > 0.5) {
  float tgCliffN = smoothstep(0.16, 0.30, 1.0 - abs(normalize(vTfN).y));
  if (tgCliffN > 0.04) {
    float tgNearN = 1.0 - smoothstep(4.0, 36.0, length(vTfPos.xz - cameraPosition.xz));
    float tgFine = cos(vTfPos.y * 28.0);
    float tgCoarse = cos(vTfPos.y * 9.5);
    vec3 tgUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    normal = normalize(normal + tgUp * (tgFine * 0.62 + tgCoarse * 0.9 * tgNearN) * tgCliffN);
  }
}
`;
