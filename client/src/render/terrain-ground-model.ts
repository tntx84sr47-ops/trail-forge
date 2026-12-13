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
  const out: { x: number; z: number }[] = [];
  const reach = radius + 8;
  for (const river of rivers) {
    const off = river.width / 2 + 1.05;
    const pts = river.pts;
    for (let i = 1; i < pts.length && out.length < cap; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const len = Math.hypot(abx, abz) || 1;
      const nx = -abz / len;
      const nz = abx / len;
      const steps = Math.max(1, Math.round(len / 3.2));
      for (let s = 0; s <= steps && out.length < cap; s++) {
        const t = s / steps;
        const x = a.x + abx * t;
        const z = a.z + abz * t;
        if ((x - cx) ** 2 + (z - cz) ** 2 > reach * reach) continue;
        out.push({ x: x + nx * off, z: z + nz * off });
        if (out.length < cap) out.push({ x: x - nx * off, z: z - nz * off });
      }
    }
  }
  return out;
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
  const surface = q.riverAt(x, z)?.surface ?? q.waterY;
  if (allowReed && bank && y > surface - 0.25 && y < surface + 2.2 && reeds.length < caps.reeds && h > 0.35) {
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
    pushShore(pebbles, reeds, q, s.x, s.z, groundHash(n, 1, salt + 20), caps, true);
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
        eye: stand(q, roadHit.x - roadHit.tx * 3.5 + roadHit.tz * 2.4, roadHit.z - roadHit.tz * 3.5 - roadHit.tx * 2.4, 3.1),
        at: [roadHit.x + roadHit.tx * 8, q.heightAt(roadHit.x + roadHit.tx * 8, roadHit.z + roadHit.tz * 8) + 0.15, roadHit.z + roadHit.tz * 8],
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
    eye: stand(q, face.x + dx * 8, face.z + dz * 8, 2.4),
    at: [face.x - dx * 2, q.heightAt(face.x, face.z) + 2.8, face.z - dz * 2],
  };
  return [meadow, road, shore, cliff];
}

/**
 * Inserted in the terrain fragment shader, after the existing splat, only when uTfGround is 1.
 * Cliff faces get horizontal strata and triplanar rock (no stretched top-down photo).
 * Banks get mud, pebbles and reed litter. Roads get a packed centre, ruts and a gravel shoulder.
 * Flat ground gets a second, much larger texture scale so the 7 m tile stops repeating.
 */
export const GROUND_FRAG = `
if (uTfGround > 0.5) {
  float tgCliff = smoothstep(0.10, 0.40, 1.0 - nn.y);
  float tgSoil = smoothstep(0.08, 0.30, 1.0 - nn.y) * (1.0 - tgCliff);
  float tgAbove = vTfPos.y - uWaterY;
  float tgMoist = (1.0 - smoothstep(0.02, 1.5, tgAbove)) * (1.0 - tgCliff);
  float tgMacro = tfNoise(wp * 0.016);
  float tgBlot = tfNoise(wp * 0.043 + 2.7);
  float tgGrain = tfNoise(wp * 2.8) * 0.65 + tfNoise(wp * 9.0) * 0.35;
  vec3 tgFar = texture2D(map, wp / 27.0).rgb;
  col *= mix(vec3(1.0), vec3(0.78, 0.88, 0.74) + tgFar * 0.6, 0.48 * (1.0 - tgCliff));
  col = mix(col, col * vec3(0.72, 0.58, 0.38) + vec3(0.20, 0.13, 0.06), smoothstep(0.56, 0.84, tgMacro) * 0.62 * (1.0 - tgCliff));
  col = mix(col, col * vec3(0.55, 0.92, 0.42), smoothstep(0.60, 0.86, tgBlot) * 0.34 * (1.0 - tgSoil) * (1.0 - tgCliff));
  col *= 0.88 + 0.24 * tgGrain;
  if (tgSoil > 0.05) {
    vec2 tgA = wp / 3.8;
    vec2 tgB = vec2(tgA.x * 0.78 - tgA.y * 0.62, tgA.x * 0.62 + tgA.y * 0.78) * 0.41 + vec2(0.17, 0.39);
    vec3 tgDirt = mix(texture2D(uDirt, tgA).rgb, texture2D(uDirt, tgB).rgb, 0.5) * vec3(0.98, 0.84, 0.62);
    col = mix(col, tgDirt, tgSoil * 0.78);
  }
  if (tgCliff > 0.04) {
    vec3 tgW = abs(nn);
    tgW = tgW * tgW;
    tgW /= tgW.x + tgW.y + tgW.z;
    vec3 tgX = texture2D(uRock, vTfPos.zy / 2.4).rgb;
    vec3 tgY = texture2D(uRock, vTfPos.xz / 3.2 + vec2(0.19, 0.47)).rgb;
    vec3 tgZ = texture2D(uRock, vTfPos.xy / 2.4).rgb;
    vec3 tgTri = tgX * tgW.x + tgY * tgW.y + tgZ * tgW.z;
    vec3 tgX2 = texture2D(uRock, vTfPos.zy / 0.68 + vec2(2.3, 1.1)).rgb;
    vec3 tgZ2 = texture2D(uRock, vTfPos.xy / 0.68 + vec2(1.4, 3.8)).rgb;
    tgTri = mix(tgTri, tgX2 * tgW.x + tgY * tgW.y + tgZ2 * tgW.z, 0.4);
    float tgBand = vTfPos.y * 1.7 + (tfNoise(vTfPos.xz * 0.09) - 0.5) * 0.5;
    float tgLayer = mod(floor(tgBand), 3.0);
    vec3 tgTone = tgLayer < 0.5 ? vec3(0.16, 0.15, 0.14) : (tgLayer < 1.5 ? vec3(0.98, 0.74, 0.40) : vec3(0.82, 0.80, 0.74));
    float tgSeam = smoothstep(0.0, 0.07, fract(tgBand)) * smoothstep(0.18, 0.05, fract(tgBand));
    tgTone *= 0.42 + 0.58 * tgSeam;
    vec3 tgFace = mix(tgTone, tgTone * tgTri * 1.35, 0.4);
    col = mix(col, tgFace * (0.9 + 0.2 * tgGrain), tgCliff * 0.92);
  }
  #ifdef TF_W2
  tgMoist = max(tgMoist, (1.0 - smoothstep(0.0, 7.0, riverE)) * (1.0 - tgCliff));
  #endif
  vec3 tgMud = vec3(0.30, 0.22, 0.14) * (0.82 + 0.36 * tfNoise(wp * 1.25));
  col = mix(col, tgMud, smoothstep(0.12, 0.8, tgMoist) * 0.78);
  tfWetK = max(tfWetK, tgMoist * 0.82);
  #ifdef TF_W2
  float tgShore = smoothstep(0.08, 0.45, riverE) * (1.0 - smoothstep(1.8, 4.2, riverE));
  #else
  float tgShore = smoothstep(0.06, 0.22, tgAbove) * (1.0 - smoothstep(0.75, 1.55, tgAbove));
  #endif
  if (tgShore > 0.4) {
    vec2 tgCell = floor(wp / 0.42);
    vec2 tgF = fract(wp / 0.42) - 0.5;
    float tgH = tfHash(tgCell);
    vec2 tgOff = tgF - (vec2(tfHash(tgCell + 1.7), tfHash(tgCell + 9.2)) - 0.5) * 0.55;
    float tgRad = 0.09 + 0.1 * tgH;
    float tgPeb = smoothstep(tgRad, tgRad * 0.45, length(tgOff * vec2(1.2, 0.75 + 0.35 * tgH))) * step(0.84, tgH);
    vec3 tgPebC = mix(vec3(0.26, 0.23, 0.20), vec3(0.48, 0.44, 0.38), tfHash(tgCell + 4.4));
    col = mix(col, tgPebC, tgPeb * tgShore);
    float tgReedX = abs(fract(wp.x * 2.1 + tfHash(vec2(floor(wp.y * 1.4), 3.0)) * 4.0) - 0.5);
    float tgReed = smoothstep(0.035, 0.0, tgReedX) * step(0.74, tfHash(floor(wp * vec2(1.4, 1.9))));
    col = mix(col, vec3(0.12, 0.28, 0.09), tgReed * tgShore * 0.65);
  }
  if (pathK > 0.05) {
    vec3 tgPack = texture2D(uDirt, wp / 2.0).rgb * vec3(0.55, 0.40, 0.26);
    col = mix(col, tgPack, pathK * 0.75);
    float tgRut = smoothstep(0.16, 0.02, abs(pd - 0.42)) + smoothstep(0.12, 0.02, abs(pd - 0.08));
    col = mix(col, tgPack * vec3(0.72, 0.68, 0.6), clamp(tgRut, 0.0, 1.0) * pathK * 0.65);
  }
  #ifdef TF_W2
  if (roadE < 2.0 && !(roadSid > 5.5 && roadSid < 8.5)) {
    float tgEx = (texture2D(uGround, (wp + vec2(0.6, 0.0) + uGroundHalf) / (2.0 * uGroundHalf)).r * 255.0 - 128.0) / 12.0;
    float tgEz = (texture2D(uGround, (wp + vec2(0.0, 0.6) + uGroundHalf) / (2.0 * uGroundHalf)).r * 255.0 - 128.0) / 12.0;
    vec2 tgG = vec2(tgEx - roadE, tgEz - roadE);
    float tgGl = length(tgG);
    vec2 tgAcross = tgGl > 1e-3 ? tgG / tgGl : vec2(1.0, 0.0);
    float tgAlong = dot(wp, vec2(-tgAcross.y, tgAcross.x));
    float tgWob = (tfNoise(vec2(tgAlong * 0.13, 2.2)) - 0.5) * 0.2;
    float tgIn = 1.0 - smoothstep(-0.2, 0.4, roadE);
    float tgSh = smoothstep(-0.1, 0.25, roadE) * (1.0 - smoothstep(0.25, 1.4, roadE));
    float tgR1 = smoothstep(0.15, 0.02, abs(roadE + 0.5 + tgWob));
    float tgR2 = smoothstep(0.15, 0.02, abs(roadE + 1.1 - tgWob));
    vec3 tgDirtR = texture2D(uDirt, wp / 2.15).rgb;
    vec3 tgGravel = mix(texture2D(uRock, wp / 1.45).rgb, vec3(0.62, 0.58, 0.52), 0.45);
    vec3 tgCentre = (roadSid > 1.5 && roadSid < 3.5) ? tgGravel * vec3(0.92, 0.90, 0.86)
      : (roadSid > 9.5 ? texture2D(uSand, wp / 3.0).rgb * vec3(0.75, 0.70, 0.60) : tgDirtR * vec3(0.58, 0.44, 0.30));
    col = mix(col, tgCentre * (0.84 + 0.22 * tgGrain), tgIn * (1.0 - tgCliff) * 0.8);
    col = mix(col, tgCentre * vec3(0.70, 0.66, 0.58), (tgR1 + tgR2) * tgIn * 0.55);
    col = mix(col, tgGravel, tgSh * (1.0 - tgCliff) * 0.55);
  }
  #endif
}
`;

/** Horizontal grooves on steep faces, in the normal pass. Same gate. */
export const GROUND_NORM = `
if (uTfGround > 0.5) {
  float tgBand = vTfPos.y * 1.7 + (tfNoise(vTfPos.xz * 0.09) - 0.5) * 0.5;
  float tgCliffN = smoothstep(0.25, 0.62, 1.0 - abs(normalize(vTfN).y));
  float tgGroove = cos(fract(tgBand) * 6.28318);
  vec3 tgUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  normal = normalize(normal + tgUp * tgGroove * 0.55 * tgCliffN);
}
`;

/** Triplanar rock on boulder meshes so a round stone is not a stretched UV unwrap. */
export const ROCK_FRAG = `
#ifdef USE_MAP
  vec3 tgW = abs(normalize(tfNw));
  tgW = tgW * tgW;
  tgW /= tgW.x + tgW.y + tgW.z + 1e-4;
  vec3 tgAlb = texture2D(map, tfW.zy * 0.45).rgb * tgW.x
    + texture2D(map, tfW.xz * 0.45 + vec2(0.13, 0.27)).rgb * tgW.y
    + texture2D(map, tfW.xy * 0.45).rgb * tgW.z;
  float tgSeam = smoothstep(0.04, 0.16, fract(tfW.y * 1.6));
  tgAlb *= 0.74 + 0.32 * tgSeam;
  diffuseColor.rgb *= tgAlb;
#endif
`;
