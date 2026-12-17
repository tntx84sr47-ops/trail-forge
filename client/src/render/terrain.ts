import * as THREE from 'three';
import { setDrawnTerrain } from '../actors/grounding';
import { attachNearPatch } from './near-patch';
import type { Game } from '@shared/index.ts';
import { attachGlbRocks } from './rocks.ts';
import { fx } from './fx.ts';
import { applyWind } from './wind.ts';
import { applyCoverFade } from './gfx/cover-fade';
import { shrubGeometry, fernGeometry } from './gfx/plant-geometry';
import { budgetUndergrowth } from './undergrowth-budget'; // ==== LIVEOPS ==== UNDERGROWTH-BUDGET
import { SKY_GLSL, type SkyRig } from './sky.ts';
import { texture } from '../assets/loader.ts';
import { createHeightContext } from '@shared/terrain.ts';
import type { World2Model } from '@shared/world/index.ts';
import { bakeGround, REGION_GROUND, SDF_PER_M, SURFACE_STEP } from './world2/ground-bake';
import { createGradedTerrainGeometry } from './world2/terrain-stream';
import { createRiverMeshes } from './world2/rivers-mesh';
import { createDivingStoneMesh } from './world2/diving-stone-mesh'; // W63
import { LAKE_LEAVES, lakeDriftDir } from '@shared/world/lake-leaves.ts'; // W51
import { wantExtraTerrainNormals } from './terrain-normals.ts';
import { v1PathField } from './world2/v1-paths-field'; // W106 V1-FOOTPATHS
import { PATH_FIELD } from './world2/v1-paths-bake'; // W115 the brook bed's edge
import { applyWetMeadow } from './world2/v1-brook-valley'; // W116
import { SPLAT_EDGE, splatBandNoise } from './world2/splat-edge'; // W117
import { bakeLie, meadowTint, V1_LIE } from '@shared/world/v1-meadow-lie.ts'; // W120 MEADOW-MACRO
import { desireTexture } from './world2/desire-lines'; // W110 DESIRE-LINES
import { DESIRE } from '@shared/world/desire-lines.ts';
import { applyTrodden } from './world2/trodden'; // W111 TRODDEN-GROUND
import { trampleMeadow } from './world2/v1-trample'; // W148
import { createBrooks } from './world2/v1-brook'; // W112 V1-BROOK

const SIZE = 1600;
const SIZE_V2 = 2200;
/** W120: ?meadow=0 turns the v1 meadow macro tint and aerial perspective off (before/after shots). */
const meadowMacroOn = (): boolean => !/[?&]meadow=0/.test(globalThis.location?.search ?? '');
const PATHS = 6;

function loadRepeat(url: string, rep = 48): THREE.Texture {
  return texture(url, { wrap: true, repeat: rep, anisotropy: 4, priority: 'core' });
}

function loadNor(url: string, rep = 48): THREE.Texture {
  return texture(url, { normal: true, wrap: true, repeat: rep, anisotropy: 4, priority: 'near' });
}

/** W112: the last drawn ground built (the v1 brook lays its water on it). */
let lastTerrain: THREE.Mesh | null = null;

/** 4-layer splat (grass/dirt/rock/sand) on Poly Haven 1k maps + trail darkening. */
export function createTerrain(game: Game, quality: 'low' | 'medium' | 'high' | 'ultra'): THREE.Mesh {
  const v2 = game.state.worldV === 2;
  const size = v2 ? SIZE_V2 : SIZE;
  const seg = (quality === 'ultra' ? 220 : quality === 'high' ? 180 : quality === 'medium' ? 120 : 80) * (v2 ? 2 : 1);
  // T-36 W6: v2 uses one graded mesh that follows the camera (world2/terrain-stream.ts); `?terrain=uniform` = old grid
  const w2g: World2Model | undefined = v2 ? createHeightContext(game.state.seed, game.state.mapId, 2).world2 : undefined;
  const graded = w2g && !/[?&]terrain=uniform/.test(globalThis.location?.search ?? '') ? createGradedTerrainGeometry(game, w2g, quality, size / 2) : null;
  const geo = graded ? graded.geo : new THREE.PlaneGeometry(size, size, seg, seg);
  if (!graded) geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // splat weights packed in vertex color: r=grass g=dirt b=rock, sand = 1-rgb sum clamped
  const colors = new Float32Array(pos.count * 3);
  const florida = game.state.mapId === 'florida';
  const camp = game.state.camp;
  const lake = game.state.lake;

  // T-36 A2: v2 paints by region (polygons) instead of v1 height bands, and reads heights once per vertex.
  const w2: World2Model | undefined = v2 ? createHeightContext(game.state.seed, game.state.mapId, 2).world2 : undefined;
  const tints = new Float32Array(pos.count * 3).fill(1);
  if (w2 && !graded) paintWorld2(game, w2, pos, seg, colors, tints);
  /** v1 splat weights at (x, z) with ground y and the 3 m height difference n across x (W17: shared with the near patch). */
  // W120 MEADOW-MACRO: the lie of the land (hollows lush, crests and sunny slopes dry) + field patches tint the v1 grass
  const lie = !v2 && meadowMacroOn() ? bakeLie((x, z) => game.heightAt(x, z), game.state.seed, game.state.mapId) : null;
  const paintV1 = (x: number, z: number, y: number, n: number, out: Float32Array, i: number, tintOut?: Float32Array): void => {
    if (lie && tintOut) meadowTint(lie, x, z, tintOut, i);
    const slope = Math.min(1, Math.abs(n) * 0.18);
    const lakeD = Math.hypot(x - lake.x, z - lake.z);
    // Grass-first meadow; sand only on lake shore / beach fringe (not whole map).
    // W117 SPLAT-EDGES: the height bands blend over ~1.2 m (were hard steps at the grid vertices, so every border ran
    // along the triangle edges as a staircase); the band centres are where they were
    const sm = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    // …and the upland bands wander up and down by up to ±bandM (smooth noise), so their borders bend instead of tracing contours
    const yb = y + splatBandNoise(x, z) * SPLAT_EDGE.bandM;
    const yl = y + splatBandNoise(x + 31.7, z - 17.3) * SPLAT_EDGE.lowBandM; // the low sandy flats: smaller, the ground is flat there
    let grass = 0.35 + 0.57 * sm(4.6, 5.4, yl) - 0.74 * sm(15.4, 16.6, yb);
    let dirt = 0.07 + 0.19 * sm(11.4, 12.6, yb) * (1 - sm(17.4, 18.6, yb));
    let rock = 0.03 + 0.69 * Math.max(sm(0.34, 0.46, slope), sm(16.4, 17.6, yb));
    let sand = 0.02;
    if (lakeD < 108 && y < 6.2) {
      const shore = Math.exp(-Math.max(0, lakeD - 86) * 0.14);
      sand = Math.max(sand, 0.85 * shore * (1 - sm(5.6, 6.2, y)));
    }
    sand = Math.max(sand, 0.55 * (1 - sm(4.8, 5.3, yl)));
    if (florida && lakeD > 120 && y < 6.5) sand = Math.max(sand, 0.22);
    grass = Math.max(0.05, grass - sand * 0.82);
    // Soft footpaths near camp → lake (worn grass → dirt), not whole meadow dirt
    const trail = Math.exp(-Math.hypot(x - camp.x, z - camp.z) * 0.014) * 0.12;
    dirt += trail;
    grass -= trail * 0.35;
    // Micro color noise so splat transitions feel organic
    const nHash = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    const noise = (nHash - Math.floor(nHash)) * 0.08 - 0.04;
    grass = Math.max(0, grass + noise);
    dirt = Math.max(0, dirt - noise * 0.5);
    const sum = grass + dirt + rock + sand || 1;
    grass /= sum;
    dirt /= sum;
    rock /= sum;
    out[i * 3] = grass;
    out[i * 3 + 1] = dirt;
    out[i * 3 + 2] = rock;
  };
  for (let i = 0; i < (w2 || graded ? 0 : pos.count); i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = game.heightAt(x, z);
    pos.setY(i, y);
    paintV1(x, z, y, game.heightAt(x + 1.5, z) - game.heightAt(x - 1.5, z), colors, i, tints);
  }
  if (lie) { // W120 QA: the spread of the grass tint (red channel: lush < 1 < dry)
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < pos.count; i++) { lo = Math.min(lo, tints[i * 3]!); hi = Math.max(hi, tints[i * 3]!); }
    (globalThis as unknown as { __tfMeadow?: unknown }).__tfMeadow = { on: true, redMin: lo, redMax: hi, verts: pos.count };
  }
  // Custom splat weights — NOT vertexColors (Three would multiply albedo by weights and crush brightness).
  if (!graded) {
    geo.setAttribute('splat', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
    geo.computeVertexNormals();
  }

  const grassMap = loadRepeat('./assets/ground/grass_meadow.jpg', florida ? 150 : 130);
  const dirtMap = loadRepeat('./assets/ground/dirt_diff.jpg', 52);
  const rockMap = loadRepeat('./assets/ground/rock_diff.jpg', 48);
  const sandMap = loadRepeat('./assets/ground/sand_diff.jpg', 64);
  const grassNor = loadNor('./assets/ground/grass_meadow_nor.jpg', florida ? 150 : 130);
  const dirtNor = loadNor('./assets/ground/dirt_nor.jpg', 52);
  // G186: rock/sand normals only on high/ultra (LOD budget); dirtNor always (cheap dirt paths)
  const extraNor = wantExtraTerrainNormals(quality);
  const rockNor = extraNor ? loadNor('./assets/ground/rock_nor.jpg', 48) : null;
  const sandNor = extraNor ? loadNor('./assets/ground/sand_nor.jpg', 64) : null;

  const mat = new THREE.MeshStandardMaterial({
    map: grassMap,
    normalMap: grassNor,
    color: new THREE.Color(0xf2ffe0), // meadow lift — never grey/brown
    roughness: 0.86,
    metalness: 0.02,
    vertexColors: false,
  });
  // Worn footpaths: camp → villages and camp → lake shore, drawn as crisp-edged segments in the fragment shader.
  const paths: number[] = [];
  const addPath = (ax: number, az: number, bx: number, bz: number) => {
    if (paths.length < 4 * PATHS) paths.push(ax, az, bx, bz);
  };
  const vil = [...(game.state.villages ?? [])]
    .map((v) => ({ x: v.center.x, z: v.center.z, d: Math.hypot(v.center.x - camp.x, v.center.z - camp.z) }))
    .sort((p, q) => p.d - q.d)
    .slice(0, PATHS - 1);
  if (!w2) for (const v of vil) addPath(camp.x, camp.z, v.x, v.z);
  if (!w2) {
    const dx = camp.x - lake.x;
    const dz = camp.z - lake.z;
    const dl = Math.hypot(dx, dz) || 1;
    addPath(camp.x, camp.z, lake.x + (dx / dl) * 96, lake.z + (dz / dl) * 96);
  }
  // W106: the v1 footpaths meander (and side paths join the villages): a baked distance field replaces the straight segments
  const pathField = w2 ? null : v1PathField(game);
  if (pathField) paths.length = 0;
  while (paths.length < 4 * PATHS) paths.push(1e5, 1e5, 1e5, 1e5);
  const pathVecs = Array.from({ length: PATHS }, (_, i) => new THREE.Vector4(paths[i * 4], paths[i * 4 + 1], paths[i * 4 + 2], paths[i * 4 + 3]));

  let groundTex: THREE.DataTexture | null = null;
  let groundHalf = 1100;
  if (w2) {
    const bake = bakeGround(w2);
    groundHalf = bake.half;
    groundTex = new THREE.DataTexture(bake.data, bake.size, bake.size, THREE.RGBAFormat, THREE.UnsignedByteType);
    groundTex.magFilter = groundTex.minFilter = THREE.LinearFilter;
    groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
    groundTex.needsUpdate = true;
  }
  const holeRect = new THREE.Vector4(1e6, 1e6, -1e6, -1e6); // W17: empty until the near patch is placed
  mat.onBeforeCompile = (shader) => {
    THREE.Material.prototype.onBeforeCompile.call(mat, shader, undefined as never);
    shader.uniforms.uDirt = { value: dirtMap };
    shader.uniforms.uRock = { value: rockMap };
    shader.uniforms.uSand = { value: sandMap };
    shader.uniforms.uDirtNor = { value: dirtNor };
    // G186: stand-in when rock/sand maps are not loaded (shader gates on uDetail ≥ 2)
    const flatNor = grassNor;
    shader.uniforms.uRockNor = { value: rockNor ?? flatNor };
    shader.uniforms.uSandNor = { value: sandNor ?? flatNor };
    shader.uniforms.uWet = fx.wet;
    shader.uniforms.uDetail = fx.groundDetail;
    shader.uniforms.uWaterY = { value: game.waterLevel };
    shader.uniforms.uPath = { value: pathVecs };
    if (pathField) {
      shader.uniforms.uPathTex = { value: pathField.tex };
      shader.uniforms.uPathRect = { value: pathField.rect };
      if (pathField.bed) { shader.uniforms.uBedTex = { value: pathField.bed.tex }; shader.uniforms.uBedRect = { value: pathField.bed.rect }; } // W115
      if (pathField.valley) { shader.uniforms.uValleyTex = { value: pathField.valley.tex }; shader.uniforms.uValleyRect = { value: pathField.valley.rect }; } // W116
    }
    if (!w2) {
      const wear = desireTexture(); // W110: filled live by render/world2/desire-lines.ts
      shader.uniforms.uWearTex = { value: wear.tex };
      shader.uniforms.uWearRect = { value: wear.rect };
    }
    shader.uniforms.uTfHole = { value: holeRect };
    if (groundTex) {
      shader.uniforms.uGround = { value: groundTex };
      shader.uniforms.uGroundHalf = { value: groundHalf };
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 splat;
        attribute vec3 tint;
        attribute float tfPatch;
        varying float vTfPatch;
        varying vec3 vTint;
        varying vec3 vSplat;
        varying vec3 vTfPos;
        varying vec3 vTfN;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSplat = splat;
        vTfPatch = tfPatch;
        vTint = tint;
        vTfPos = position;
        vTfN = normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        #define TF_PATHS ${PATHS}
        ${groundTex ? '#define TF_W2 1' : ''}
        ${meadowMacroOn() ? `#define TF_V1AIR 1\n        const vec3 TF_AIR = vec3(${V1_LIE.airBlue.join(', ')});\n` : ''}
        ${!w2 ? `#define TF_WEAR 1\n        uniform sampler2D uWearTex;\n        uniform vec4 uWearRect;` : ''}
        ${pathField ? `#define TF_V1P 1\n        uniform sampler2D uPathTex;\n        uniform vec4 uPathRect;\n        float tfPathD(vec2 p) { return texture2D(uPathTex, (p - uPathRect.xy) * uPathRect.zw).r * ${pathField.span.toFixed(3)} - ${pathField.lo.toFixed(3)}; }` : ''}
        ${pathField?.valley ? `#define TF_V1V 1\n        uniform sampler2D uValleyTex;\n        uniform vec4 uValleyRect;` : ''}
        ${pathField?.bed ? `#define TF_V1B 1\n        uniform sampler2D uBedTex;\n        uniform vec4 uBedRect;\n        float tfBedD(vec2 p) { return texture2D(uBedTex, (p - uBedRect.xy) * uBedRect.zw).r * ${pathField.span.toFixed(3)} - ${(pathField.lo + PATH_FIELD.shaderHalfM).toFixed(3)}; }` : ''}
        varying vec3 vTint;
        varying float vTfPatch;
        uniform vec4 uTfHole;
        #ifdef TF_W2
        uniform sampler2D uGround;
        uniform float uGroundHalf;
        #endif
        uniform sampler2D uDirt;
        uniform sampler2D uRock;
        uniform sampler2D uSand;
        uniform sampler2D uDirtNor;
        uniform sampler2D uRockNor;
        uniform sampler2D uSandNor;
        uniform float uWet;
        uniform float uDetail;
        uniform float uWaterY;
        uniform vec4 uPath[TF_PATHS];
        varying vec3 vSplat;
        varying vec3 vTfPos;
        varying vec3 vTfN;
        float tfWetK = 0.0;
        // G186: splat blend weights for normal_fragment_maps (set in map_fragment)
        float tfNwG = 1.0;
        float tfNwD = 0.0;
        float tfNwR = 0.0;
        float tfNwS = 0.0;
        float tfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tfNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(tfHash(i), tfHash(i + vec2(1.0, 0.0)), f.x), mix(tfHash(i + vec2(0.0, 1.0)), tfHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float tfLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        float tfSegDist(vec2 p, vec4 s) {
          vec2 a = s.xy; vec2 ab = s.zw - s.xy;
          float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0);
          return length(p - a - ab * t);
        }
        // Two scales + a rotated second sample, blended by low-frequency noise: no visible repeat grid.
        vec3 tfAntiTile(sampler2D tex, vec2 wp, float meters, float far) {
          vec2 uv = wp / meters;
          vec3 a = texture2D(tex, uv).rgb;
          if (uDetail < 0.5 || far > 0.98) return a;
          vec2 uvB = vec2(uv.x * 0.8 - uv.y * 0.6, uv.x * 0.6 + uv.y * 0.8) * 0.31 + vec2(0.37, 0.11);
          vec3 b = texture2D(tex, uvB).rgb;
          float m = smoothstep(0.3, 0.7, tfNoise(wp * 0.045 + 3.1));
          return mix(a, b, m * (1.0 - far * 0.5));
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `
        // W17: the coarse v1 grid is not drawn under the 5 m near patch (the patch draws there)
        if (vTfPatch < 0.5 && vTfPos.x > uTfHole.x && vTfPos.x < uTfHole.z && vTfPos.z > uTfHole.y && vTfPos.z < uTfHole.w) discard;
        vec2 wp = vTfPos.xz;
        vec3 nn = normalize(vTfN);
        float far = smoothstep(90.0, 300.0, vFogDepth);
        float nLow = tfNoise(wp * 0.021);
        float nMid = tfNoise(wp * 0.11 + 7.3);
        float fleck = tfNoise(wp * 0.9);

        // Layer weights: painted splat + per-pixel slope rock; dirt gets the worn-path mask.
        float steep = smoothstep(0.2, 0.38, 1.0 - nn.y + (nMid - 0.5) * 0.09);
        float gW = vSplat.r * (1.0 - steep);
        float dW = vSplat.g * (1.0 - steep);
        float rW = max(vSplat.b, steep);
        float sW = clamp(1.0 - (vSplat.r + vSplat.g + vSplat.b), 0.0, 1.0) * (1.0 - steep);
        // W117 SPLAT-EDGES: patch borders wander (two noise octaves, strongest where two layers meet), so grass, bare earth
        // and sand meet in ragged natural edges instead of the terrain grid's straight runs
        {
          float bn = (tfNoise(wp * 0.23) - 0.5) * 0.75 + (tfNoise(wp * 0.9 + 3.7) - 0.5) * 0.4 + (tfNoise(wp * 3.1 + 9.2) - 0.5) * 0.15;
          float kG = 4.0 * gW * (1.0 - gW);
          gW = clamp(gW + bn * ${SPLAT_EDGE.warp.toFixed(2)} * kG, 0.0, 1.0);
          dW = clamp(dW - bn * ${SPLAT_EDGE.warp.toFixed(2)} * 4.0 * dW * (1.0 - dW), 0.0, 1.0);
          float sn = (tfNoise(wp * 0.31 + 17.0) - 0.5) * 0.8 + (tfNoise(wp * 1.4 + 5.0) - 0.5) * 0.3;
          sW = clamp(sW + sn * ${SPLAT_EDGE.warp.toFixed(2)} * 4.0 * sW * (1.0 - sW), 0.0, 1.0);
        }

        float pd = 1e4;
        for (int i = 0; i < TF_PATHS; i++) pd = min(pd, tfSegDist(wp, uPath[i]));
        #ifdef TF_V1P
        pd = min(pd, tfPathD(wp));
        #endif
        float wearK = 0.0;
        #ifdef TF_WEAR
        // W110: the family's own desire lines — passes over this spot (noisy edge), worn grass first, then bare earth
        float wearP = texture2D(uWearTex, (wp - uWearRect.xy) * uWearRect.zw).r * ${DESIRE.cap.toFixed(1)} * (0.8 + 0.4 * tfNoise(wp * 1.3));
        wearK = smoothstep(${DESIRE.showFrom.toFixed(1)}, ${DESIRE.full.toFixed(1)}, wearP);
        #endif
        float pe = pd + (tfNoise(wp * 0.8) - 0.5) * 0.55 + (nMid - 0.5) * 0.3;
        float pathK = (1.0 - smoothstep(1.05, 1.4, pe)) * (1.0 - steep) * (1.0 - smoothstep(0.0, 1.0, sW * 1.4));
        float rim = smoothstep(1.2, 1.55, pe) * (1.0 - smoothstep(1.55, 2.3, pe)) * (1.0 - steep);

        vec3 grassC = tfAntiTile(map, wp, 7.0, far) * vTint;
        #ifdef TF_W2
        // T-36: authored roads and rivers from the baked distance field.
        vec4 gt = texture2D(uGround, (wp + uGroundHalf) / (2.0 * uGroundHalf));
        float roadE = (gt.r * 255.0 - 128.0) / ${SDF_PER_M.toFixed(1)} + (tfNoise(wp * 0.7) - 0.5) * 0.45 + (nMid - 0.5) * 0.25;
        float roadSid = floor(gt.g * 255.0 / ${SURFACE_STEP.toFixed(1)} + 0.5);
        float riverE = (gt.b * 255.0 - 128.0) / ${SDF_PER_M.toFixed(1)};
        float roadK = (1.0 - smoothstep(-0.2, 0.35, roadE)) * (1.0 - steep * 0.5);
        float shoulder = smoothstep(-0.2, 0.4, roadE) * (1.0 - smoothstep(0.4, 1.6, roadE));
        pathK = max(pathK, 0.0);
        #endif
        vec3 lush = vec3(0.78, 1.08, 0.72);
        vec3 dry = vec3(1.18, 1.04, 0.62);
        vec3 meadowTint = mix(lush, dry, smoothstep(0.25, 0.8, nLow * 0.65 + tfNoise(wp * 0.07) * 0.35));
        meadowTint *= 0.9 + 0.22 * fleck;
        meadowTint *= mix(vec3(1.0), vec3(0.88, 1.06, 0.8), rim * 0.7);
        meadowTint *= mix(vec3(1.0), vec3(1.08, 0.98, 0.7), smoothstep(0.0, 0.45, wearK)); // W110: trampled grass yellows first
        grassC = grassC * 1.12 * meadowTint * vec3(0.98, 1.0, 0.95) * diffuse;
        vec3 dirtC = vec3(0.0);
        vec3 rockC = vec3(0.0);
        vec3 sandC = vec3(0.0);
        pathK = max(pathK, smoothstep(0.35, 1.0, wearK) * (1.0 - steep)); // W110: then the earth shows through
        float dMix = clamp(dW + pathK, 0.0, 1.0);
        if (dMix > 0.04) dirtC = tfAntiTile(uDirt, wp, 6.0, far) * vec3(1.05, 0.98, 0.9);
        if (rW > 0.04) {
          if (uDetail > 0.5) {
            vec3 tw = pow(abs(nn), vec3(4.0));
            tw /= tw.x + tw.y + tw.z;
            vec3 rx = texture2D(uRock, vTfPos.zy / 9.0).rgb;
            vec3 rz = texture2D(uRock, vTfPos.xy / 9.0).rgb;
            vec3 ry = texture2D(uRock, vTfPos.xz / 9.0 + vec2(0.3, 0.7)).rgb;
            rockC = rx * tw.x + ry * tw.y + rz * tw.z;
          } else {
            rockC = texture2D(uRock, wp / 9.0).rgb;
          }
        }
        if (sW > 0.04) sandC = tfAntiTile(uSand, wp, 7.0, far);

        // Height blend: the tall grain of each material wins at the border instead of a linear cross-fade.
        vec4 w4 = vec4(gW, dMix, rW, sW);
        vec4 h4 = vec4(tfLum(grassC) * 0.8 + 0.1, 1.0 - tfLum(dirtC) * 0.9, tfLum(rockC) * 0.9 + 0.15, 0.55 + 0.3 * tfLum(sandC));
        vec4 a4 = w4 * 1.15 + h4 * 0.5 * step(0.001, w4);
        float aMax = max(max(a4.x, a4.y), max(a4.z, a4.w)) - 0.3;
        vec4 b4 = max(a4 - aMax, 0.0) * step(0.001, w4);
        b4 /= max(b4.x + b4.y + b4.z + b4.w, 1e-3);
        vec3 col = grassC * b4.x + dirtC * b4.y + rockC * b4.z + sandC * b4.w;
        col *= mix(vec3(0.96, 1.0, 0.94), vec3(1.05, 1.01, 0.93), nLow);
        col = mix(col, col * vec3(0.8, 0.74, 0.62), pathK * 0.35);
        #ifdef TF_W2
        {
          // surface ids: 0 packed_earth 1 gravel 2 stone 3 stone_steps 4 roots 5 grass 6 bridge 7 bridge_or_ferry 8 boardwalk 9 karst 10 sand
          vec3 dirtR = tfAntiTile(uDirt, wp, 5.0, far) * vec3(1.05, 0.96, 0.86);
          vec3 rockR = texture2D(uRock, wp / 4.5).rgb;
          vec3 sandR = tfAntiTile(uSand, wp, 6.0, far);
          vec3 roadC = dirtR;
          if (roadSid > 0.5 && roadSid < 1.5) roadC = mix(rockR * vec3(1.12, 1.1, 1.05), vec3(0.62, 0.6, 0.56), 0.35) * (0.85 + 0.3 * fleck);
          else if (roadSid > 1.5 && roadSid < 3.5) roadC = rockR * vec3(0.95, 0.95, 0.98) * (roadSid > 2.5 ? 0.85 + 0.25 * step(0.5, fract(dot(wp, vec2(0.7071)) * 0.9)) : 1.0);
          else if (roadSid > 3.5 && roadSid < 4.5) roadC = dirtR * vec3(0.78, 0.68, 0.58);
          else if (roadSid > 4.5 && roadSid < 5.5) roadC = mix(grassC, dirtR, 0.55);
          else if ((roadSid > 5.5 && roadSid < 6.5) || (roadSid > 7.5 && roadSid < 8.5)) roadC = vec3(0.5, 0.36, 0.22) * (0.8 + 0.35 * step(0.18, fract(wp.x * 1.6 + wp.y * 1.6)));
          else if (roadSid > 8.5 && roadSid < 9.5) roadC = mix(rockR, vec3(0.86, 0.84, 0.78), 0.5);
          else if (roadSid > 9.5) roadC = sandR * vec3(1.02, 0.98, 0.9);
          col = mix(col, col * vec3(0.86, 0.9, 0.8), shoulder * 0.5);
          col = mix(col, roadC, roadK);
          // wet banks and riverbed (the bed is seen through the water ribbon)
          float bank = 1.0 - smoothstep(0.0, 2.6, riverE);
          float bed = 1.0 - smoothstep(-0.4, 0.2, riverE);
          col = mix(col, col * vec3(0.62, 0.6, 0.52), bank * 0.6 * (1.0 - roadK));
          col = mix(col, mix(rockR, dirtR, 0.5) * 0.55, bed * (1.0 - roadK));
          tfWetK = max(tfWetK, bank * 0.7 * (1.0 - roadK));
        }
        #endif

        // Wet dark sand at the waterline (darkens and gets glossy), plus rain wetness everywhere.
        float shoreWet = (1.0 - smoothstep(uWaterY + 0.05, uWaterY + 0.9 + nMid * 0.35, vTfPos.y)) * (1.0 - steep);
        tfWetK = clamp(max(tfWetK, max(shoreWet * (0.4 + 0.6 * b4.w + 0.3 * b4.y), uWet * (0.55 + 0.45 * (b4.y + b4.w)))), 0.0, 1.0); // W115: keeps the v2 wet banks (was overwritten)
        #ifdef TF_V1V
        {
          // W116 BROOK-VALLEY: the brook's valley floor is wet meadow — lusher, cooler green on the grass, darker in its hollows
          float vk = texture2D(uValleyTex, (wp - uValleyRect.xy) * uValleyRect.zw).r;
          vk = smoothstep(0.05, 0.95, vk * (0.85 + 0.3 * tfNoise(wp * 0.35)));
          // (the meadow is near the edge of the colour range: a plain darkening hardly shows, so it also turns bluer-green)
          vec3 wetMeadow = mix(col * vec3(0.58, 0.76, 0.7), vec3(0.09, 0.24, 0.14) * (0.6 + 2.2 * tfLum(col)), 0.35) * (0.9 + 0.2 * tfNoise(wp * 2.3));
          col = mix(col, wetMeadow, vk * clamp(b4.x * 1.4, 0.0, 1.0));
          col = mix(col, col * vec3(0.9, 0.95, 0.88), vk * b4.y * 0.6); // bare earth there is darker, damp
        }
        #endif
        #ifdef TF_V1B
        {
          // W115 BROOK-EDGE: the brook's bed is dark wet silt with gravel (seen through the clear shallows), its banks damp,
          // darker and glossy for ~1.6 m; the edge wanders (noise) instead of running as two parallel lines
          float be = tfBedD(wp) + (tfNoise(wp * 1.7) - 0.5) * 0.5 + (nMid - 0.5) * 0.3;
          float bedK = 1.0 - smoothstep(-0.3, 0.12, be);
          float bankK = (1.0 - smoothstep(0.0, 1.6, be)) * (1.0 - bedK) * (1.0 - steep * 0.5);
          vec3 silt = tfAntiTile(uDirt, wp, 2.5, far) * vec3(0.62, 0.56, 0.46);
          float grav = smoothstep(0.58, 0.82, tfNoise(wp * 4.3 + 7.1));
          silt = mix(silt, vec3(0.34, 0.33, 0.3) * (0.8 + 0.4 * fleck), grav * 0.45);
          col = mix(col, col * vec3(0.66, 0.74, 0.58), bankK * 0.8);
          col = mix(col, silt, bedK);
          tfWetK = max(tfWetK, max(bankK * 0.55, bedK * 0.45));
        }
        #endif
        // G167: stronger rain soak darken (wetness-model groundDarken ~0.55)
        col *= 1.0 - 0.55 * tfWetK;

        // Far ground melts into the fog colour and loses its fine contrast.
        float lumC = tfLum(col);
        col = mix(col, mix(vec3(lumC), col, 0.8), far * 0.7);
        col = mix(col, fogColor * 0.85, smoothstep(220.0, 800.0, vFogDepth) * 0.35);
        #ifdef TF_V1AIR
        // W120 (v1) + W121 (v2): aerial perspective — the far meadow keeps its brightness but takes the blue-grey hue of the air (the
        // same haze as the W119 hill bands), so the land meets the hills instead of standing out bright lime
        float air = smoothstep(${V1_LIE.airNear.toFixed(1)}, ${V1_LIE.airFar.toFixed(1)}, vFogDepth) * ${V1_LIE.airK.toFixed(2)};
        vec3 airC = mix(fogColor, TF_AIR, 0.5);
        airC *= tfLum(col) / max(tfLum(airC), 1e-3);
        col = mix(col, airC, air);
        #endif
        float lumF = tfLum(col);
        if (lumF < 0.006) col = vec3(0.42, 0.55, 0.28);
        vec4 diffuseColor0 = vec4(col, opacity);
        diffuseColor = diffuseColor0;
        // G186: feed splat weights into the normal blend
        tfNwG = b4.x; tfNwD = b4.y; tfNwR = b4.z; tfNwS = b4.w;
        `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        #ifdef USE_NORMALMAP_TANGENTSPACE
        {
          // WORLD W-A2: three r15x+ builds \`tbn\` in normal_fragment_begin and dropped perturbNormal2Arb; calling it failed
          // to compile, the whole ground vanished and only the background and floating grass were left (owner's "blue world")
          vec2 nWp = vTfPos.xz;
          vec3 nG = texture2D(normalMap, nWp / 7.0).xyz * 2.0 - 1.0;
          vec3 nD = texture2D(uDirtNor, nWp / 6.0).xyz * 2.0 - 1.0;
          vec3 nR = nG;
          vec3 nS = nG;
          // groundDetail ≥ 2 (high/ultra): rock + sand layer normals
          if (uDetail > 1.5) {
            nR = texture2D(uRockNor, nWp / 9.0).xyz * 2.0 - 1.0;
            nS = texture2D(uSandNor, nWp / 7.0).xyz * 2.0 - 1.0;
          }
          vec3 mapN = normalize(nG * max(tfNwG, 0.0) + nD * max(tfNwD, 0.0) + nR * max(tfNwR, 0.0) + nS * max(tfNwS, 0.0));
          mapN.xy *= normalScale;
          normal = normalize( tbn * mapN );
        }
        #endif
        `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.42, tfWetK);`,
      );
    (mat as THREE.MeshStandardMaterial & { userData: { shader?: unknown } }).userData.shader = shader;
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  if (!graded) geo.setAttribute('tfPatch', new THREE.BufferAttribute(new Float32Array(pos.count), 1));
  if (!v2) attachNearPatch(mesh, game, size, seg, mat, holeRect, paintV1);
  graded?.attach(mesh);
  if (w2) {
    // Rivers and bridges ride along with the terrain (rebuilt with it); they never block camera rays.
    const water = createRiverMeshes(w2, game.state.mapId === 'florida');
    const stone = createDivingStoneMesh(w2); // W63 (S-c6f903c): the flat stone by the swimming hole
    if (stone) water.add(stone);
    water.traverse((o) => (o.raycast = () => {}));
    mesh.add(water);
  }
  setDrawnTerrain(mesh); // W17: foot IK plants on the drawn triangles (actors/grounding.ts)
  lastTerrain = mesh; // W112: the brook lies on the drawn ground
  return mesh;
}

/** T-36 A2: per-vertex heights (once), splat weights and grass tint from the v2 regions, roads and rivers. */
function paintWorld2(game: Game, w: World2Model, pos: THREE.BufferAttribute, seg: number, colors: Float32Array, tints: Float32Array): void {
  const n = seg + 1;
  const ys = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    ys[i] = game.heightAt(pos.getX(i), pos.getZ(i));
    pos.setY(i, ys[i]!);
  }
  const step = Math.abs(pos.getX(1) - pos.getX(0)) || 1;
  const wl = game.waterLevel;
  const lake = game.state.lake;
  // region weights blended over ~60 m so borders are soft
  const blend = [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45]];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = ys[i]!;
    const col = i % n;
    const row = Math.floor(i / n);
    const yx = ys[row * n + Math.min(n - 1, col + 1)]! - ys[row * n + Math.max(0, col - 1)]!;
    const yz = ys[Math.min(n - 1, row + 1) * n + col]! - ys[Math.max(0, row - 1) * n + col]!;
    const slope = Math.min(1, Math.hypot(yx, yz) / (2 * step) * 0.9);
    let tr = 0;
    let tg = 0;
    let tb = 0;
    let rock = 0;
    let dirt = 0;
    let sand = 0;
    for (const [dx, dz] of blend) {
      const g = REGION_GROUND[w.regionAt(x + dx!, z + dz!).id]!;
      tr += g.tint[0];
      tg += g.tint[1];
      tb += g.tint[2];
      rock += g.rock;
      dirt += g.dirt;
      sand += g.sand;
    }
    const k = 1 / blend.length;
    tints[i * 3] = tr * k;
    tints[i * 3 + 1] = tg * k;
    tints[i * 3 + 2] = tb * k;
    rock *= k;
    dirt *= k;
    sand *= k;
    // high ridge: rock takes over with altitude; snow is left to weather
    rock = Math.max(rock, Math.min(0.85, Math.max(0, (y - 70) / 90)), slope > 0.55 ? 0.8 : slope > 0.38 ? 0.4 : 0);
    if (y < wl + 1.6 || Math.hypot(x - lake.x, z - lake.z) < 104) sand = Math.max(sand, y < wl + 1.6 ? 0.7 : 0);
    const nHash = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    const noise = (nHash - Math.floor(nHash)) * 0.08 - 0.04;
    let grass = Math.max(0.05, 1 - rock - dirt - sand + noise);
    dirt = Math.max(0, dirt - noise * 0.5);
    const sum = grass + dirt + rock + sand || 1;
    grass /= sum;
    colors[i * 3] = grass;
    colors[i * 3 + 1] = dirt / sum;
    colors[i * 3 + 2] = rock / sum;
  }
}

const WATER_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uQ;
  uniform float uRain;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    if (uQ > 1.5) {
      float w = sin(wp.x * 0.23 + uTime * 0.9) * 0.5 + sin(wp.z * 0.31 - uTime * 0.7 + wp.x * 0.1) * 0.5;
      wp.y += w * (0.035 + uRain * 0.03);
    }
    vW = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const WATER_FRAG = /* glsl */ `
  ${SKY_GLSL}
  uniform sampler2D uDepth;
  uniform vec4 uRect;
  uniform float uTime;
  uniform float uQ;
  uniform float uRain;
  uniform float uDay;
  uniform float uFlash;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec2 uLeafDir;
  varying vec3 vW;
  #include <fog_pars_fragment>
  float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float wNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // Analytic slope of a few travelling sine waves: two layers drifting in different directions.
  vec2 waveSlope(vec2 p, float t) {
    vec2 g = vec2(0.0);
    vec2 k0 = vec2(0.62, 0.31); g += k0 * 0.5 * cos(dot(k0, p) * 1.9 + t * 0.9);
    vec2 k1 = vec2(-0.28, 0.71); g += k1 * 0.4 * cos(dot(k1, p) * 2.3 - t * 0.7 + 1.7);
    vec2 k2 = vec2(0.9, -0.43); g += k2 * 0.25 * cos(dot(k2, p) * 3.7 + t * 1.3 + 4.1);
    if (uQ > 0.5) {
      vec2 k3 = vec2(-0.77, -0.5); g += k3 * 0.3 * cos(dot(k3, p * 1.7) * 2.9 - t * 1.1 + 2.3);
      vec2 k4 = vec2(0.35, 0.94); g += k4 * 0.22 * cos(dot(k4, p * 2.6) * 3.1 + t * 0.8);
      vec2 k5 = vec2(0.97, 0.2); g += k5 * 0.16 * cos(dot(k5, p * 4.4) * 2.7 - t * 1.6 + 0.6);
    }
    return g;
  }
  void main() {
    vec2 duv = (vW.xz - uRect.xy) / uRect.z;
    float depth = texture2D(uDepth, duv).r * 12.0;
    if (depth < 0.004) discard;
    vec3 toCam = cameraPosition - vW;
    float dist = length(toCam);
    vec3 v = toCam / dist;
    float t = uTime;
    float calm = 1.0 - smoothstep(60.0, 260.0, dist) * 0.7;
    vec2 g = waveSlope(vW.xz * 0.55, t) * (0.07 + uRain * 0.05) * calm;
    g += waveSlope(vW.xz * 1.35 + 11.0, t * 1.2 + 3.0) * 0.045 * calm * step(0.5, uQ);

    // Rain drop circles: one ring per 1.3 m cell, staggered phases.
    float ring = 0.0;
    if (uRain > 0.02) {
      vec2 cp = vW.xz / 1.3;
      vec2 cell = floor(cp);
      for (int i = 0; i < 2; i++) {
        vec2 c = cell + vec2(float(i) * 0.37, float(i) * 0.61);
        float h = wHash(c + float(i) * 17.0);
        float phase = fract(t * (0.7 + 0.5 * h) + h * 7.0);
        vec2 ctr = floor(c) + vec2(wHash(c + 3.1), wHash(c + 8.7));
        float r = length(cp - ctr);
        float rr = phase * 0.7;
        float on = step(h, uRain * 0.8);
        float rg = smoothstep(0.07, 0.0, abs(r - rr)) * (1.0 - phase) * on;
        ring += rg;
        vec2 dir = (cp - ctr) / max(r, 1e-3);
        g += dir * rg * 0.55;
      }
    }
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));

    float fres = 0.025 + 0.975 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    fres = clamp(fres + 0.06, 0.0, 1.0);
    vec3 r = reflect(-v, n);
    r.y = max(r.y, 0.035);
    r = normalize(r);
    vec3 skyCol = tfSkyColor(r);
    float skyL = dot(skyCol, vec3(0.3, 0.6, 0.1));

    float dT = smoothstep(0.1, 5.0, depth);
    vec3 body = mix(uShallow, uDeep, dT);
    body *= 0.22 + 0.78 * uDay;
    body += midColor * 0.07 * (1.0 - uDay * 0.5);
    body += uFlash * vec3(0.3, 0.35, 0.5);

    vec3 col = mix(body, skyCol, fres * (0.55 + 0.45 * smoothstep(0.0, 1.2, depth)));
    // Sun / moon glint
    float glint = pow(max(dot(r, normalize(sunDir)), 0.0), 380.0) + 0.15 * pow(max(dot(r, normalize(sunDir)), 0.0), 40.0);
    col += sunColor * glint * (0.2 + 0.8 * uDay) * calm * 1.4;

    // Shore foam straight from depth: a soft lapping band plus a thin bright edge, broken up by noise.
    float lap = 0.5 + 0.5 * sin(t * 0.8 + wNoise(vW.xz * 0.5) * 6.0);
    float band = 0.28 + 0.2 * lap;
    float fn = wNoise(vW.xz * 1.6 + t * 0.12) * 0.6 + wNoise(vW.xz * 4.5 - t * 0.2) * 0.4;
    float foam = (1.0 - smoothstep(0.0, band, depth)) * smoothstep(0.28, 0.65, fn);
    foam += (1.0 - smoothstep(0.0, 0.07, depth)) * 0.8;
    foam += ring * 0.35 + uRain * 0.04 * smoothstep(0.6, 0.9, wNoise(vW.xz * 7.0 + t));
    foam = clamp(foam, 0.0, 1.0) * (uQ > 0.5 ? 1.0 : 0.6);
    // W51 (S-0a9153c): a few leaves drift slowly toward the outflow (shared/world/lake-leaves.ts), one maybe per 8 m
    // cell, turning a little; on the river (W46) they carry on downstream. Metres: along / across the drift.
    float leaf = 0.0;
    vec3 lcol = vec3(0.0);
    if (dist < 120.0 && depth > 0.15) {
      vec2 lp = vec2(dot(vW.xz, uLeafDir), dot(vW.xz, vec2(-uLeafDir.y, uLeafDir.x)));
      lp.x -= t * ${LAKE_LEAVES.speed.toFixed(3)};
      vec2 lc = floor(lp / 8.0);
      float h1 = wHash(lc + 5.3);
      if (h1 > 0.5) {
        float h2 = wHash(lc + 11.9);
        float h3 = wHash(lc + 23.1);
        vec2 ctr = lc * 8.0 + vec2(1.5 + h2 * 5.0, 1.5 + h3 * 5.0) + 0.15 * vec2(sin(t * 0.5 + h2 * 9.0), cos(t * 0.4 + h3 * 7.0));
        float ang = h2 * 6.2832 + 0.3 * sin(t * 0.25 + h3 * 5.0);
        vec2 q = lp - ctr;
        q = vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
        float e = length(q / vec2(0.4, 0.7)); // a floating clump ~0.8 x 1.4 m: the lake is seen from farther than a river
        leaf = (1.0 - smoothstep(0.75, 1.0, e)) * smoothstep(0.15, 0.6, depth) * (1.0 - smoothstep(80.0, 120.0, dist));
        lcol = h1 > 0.83 ? vec3(0.86, 0.62, 0.16) : h1 > 0.66 ? vec3(0.78, 0.36, 0.12) : vec3(0.42, 0.58, 0.2);
        lcol *= 0.35 + 0.75 * uDay;
      }
    }
    col = mix(col, lcol, leaf);
    vec3 foamCol = mix(vec3(0.62, 0.7, 0.75), vec3(0.98, 1.0, 1.0), uDay) + uFlash * 0.2;
    col = mix(col, foamCol, foam);

    float alpha = mix(0.38, 0.95, smoothstep(0.0, 2.2, depth));
    alpha = max(alpha, fres * 0.9);
    alpha = max(alpha, foam * 0.9);
    alpha = max(alpha, leaf * 0.97);
    alpha *= smoothstep(0.0, 0.22, depth);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Lake: depth-coloured water with foam from depth, two drifting wave layers, fresnel, glint and the R9 sky reflected. */
export function createWater(game: Game, sky?: SkyRig): THREE.Group {
  const lake = game.state.lake;
  const group = new THREE.Group();
  group.name = 'lake';
  // Same surface the rules use for swimming/air (was a different formula → you could swim in mid-air)
  const y = game.waterLevel;
  const florida = game.state.mapId === 'florida';
  // W51 (S-0a9153c): leaves drift toward the river that drains the lake (v2), else a gentle breeze
  const hc = game.state.worldV === 2 ? createHeightContext(game.state.seed, game.state.mapId, 2) : null;
  const leafDir = lakeDriftDir(hc?.world2?.rivers, lake, hc?.lakeRadius ?? 92);

  // Depth map of the basin: 8-bit, 0 = dry land, 255 = 12 m, filtered by the GPU so shores stay smooth.
  const HALF = 108;
  const N = 160;
  const px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const wx = lake.x - HALF + ((i + 0.5) / N) * HALF * 2;
      const wz = lake.z - HALF + ((j + 0.5) / N) * HALF * 2;
      let d = Math.max(0, y - game.heightAt(wx, wz));
      if (i === 0 || j === 0 || i === N - 1 || j === N - 1) d = 0;
      const o = (j * N + i) * 4;
      px[o] = Math.min(255, Math.round((d / 12) * 255));
      px[o + 3] = 255;
    }
  }
  const depthTex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter;
  depthTex.wrapS = depthTex.wrapT = THREE.ClampToEdgeWrapping;
  depthTex.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const skyU = sky?.uniforms ?? {};
  const uniforms: Record<string, THREE.IUniform> = {
    ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    uDepth: { value: depthTex },
    uRect: { value: new THREE.Vector4(lake.x - HALF, lake.z - HALF, HALF * 2, 0) },
    uTime: fx.time,
    uQ: fx.waterQ,
    uRain: fx.rain,
    uDay: fx.day,
    uFlash: fx.flash,
    uShallow: { value: new THREE.Color(florida ? 0x3fd0c0 : 0x38b8a8).convertSRGBToLinear() },
    uDeep: { value: new THREE.Color(florida ? 0x07304a : 0x082a3a).convertSRGBToLinear() },
    uLeafDir: { value: new THREE.Vector2(leafDir.x, leafDir.z) }, // W51
  };
  // Sky uniforms are shared by reference so the reflection follows the sky every frame; without a sky we stay flat.
  const fallback: Record<string, THREE.IUniform> = {
    topColor: { value: new THREE.Color(0x5aa0e8) },
    midColor: { value: new THREE.Color(0xa8c8e8) },
    bottomColor: { value: new THREE.Color(0xe8f0d8) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color(0xffe8b0) },
    offset: { value: 0.08 },
    exponent: { value: 0.65 },
    glow: { value: 0 },
    panoOn: { value: 0 },
    wNight: { value: 0 },
    wDawn: { value: 0 },
    wDay: { value: 0 },
    wSunset: { value: 0 },
    wStorm: { value: 0 },
    offDawn: { value: 0 },
    offSunset: { value: 0 },
    offOther: { value: 0 },
    texNight: { value: null },
    texDawn: { value: null },
    texDay: { value: null },
    texSunset: { value: null },
    texStorm: { value: null },
  };
  for (const k of Object.keys(fallback)) uniforms[k] = skyU[k] ?? fallback[k]!;
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(lake.x, y, lake.z);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.name = 'water-surface';

  // Lily pads near a sheltered shore
  const lilyGeo = new THREE.CircleGeometry(0.55, 10);
  lilyGeo.rotateX(-Math.PI / 2);
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x3a8a48, roughness: 0.85, side: THREE.DoubleSide });
  const lilies = new THREE.InstancedMesh(lilyGeo, lilyMat, 48);
  const dummy = new THREE.Object3D();
  let ln = 0;
  for (let i = 0; i < 48; i++) {
    const ang = 1.1 + (i / 48) * 1.4;
    const r = 78 + (i % 7) * 1.8;
    dummy.position.set(lake.x + Math.cos(ang) * r, y + 0.06, lake.z + Math.sin(ang) * r);
    dummy.rotation.y = Math.random() * Math.PI;
    const s = 0.6 + Math.random() * 0.7;
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    lilies.setMatrixAt(ln++, dummy.matrix);
  }
  lilies.count = ln;
  lilies.instanceMatrix.needsUpdate = true;
  lilies.computeBoundingSphere();
  lilies.frustumCulled = false;

  group.add(mesh, lilies);
  // W112 V1-BROOK: the family world's brook (and its ponds) run into this lake
  const brooks = game.state.worldV === 2 ? null : createBrooks(game, uniforms, () => lastTerrain);
  if (brooks) group.add(brooks);
  return group;
}

export function createGrass(game: Game, count: number): THREE.InstancedMesh {
  const blade = new THREE.PlaneGeometry(0.12, 0.55, 1, 2);
  blade.translate(0, 0.275, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: game.state.mapId === 'florida' ? 0x72c050 : 0x58a040,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  applyWind(mat, { height: 0.55, amp: 0.4, grass: true });
  if (game.state.worldV !== 2) applyTrodden(mat, { verge: true, trample: true }); // W111: no blades on the footpaths and desire lines (v1); W146: a taller, seeding verge past them; W148: flattened along fresh tracks
  if (game.state.worldV !== 2) applyWetMeadow(mat); // W116: taller, deeper green blades on the brook's wet meadow (v1)
  const mesh = new THREE.InstancedMesh(blade, mat, count);
  const dummy = new THREE.Object3D();
  const camp = game.state.camp;
  const lake = game.state.lake;
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 10) {
    guard++;
    // Bias ~65% of blades into the play ring so the meadow looks thick (high: 60–100k)
    let x: number;
    let z: number;
    if (Math.random() < 0.65) {
      const ang = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 140;
      x = camp.x + Math.cos(ang) * r;
      z = camp.z + Math.sin(ang) * r;
    } else {
      x = (Math.random() - 0.5) * 900;
      z = (Math.random() - 0.5) * 900;
    }
    const y = game.heightAt(x, z);
    if (y < 5 || y > 16) continue;
    if (Math.hypot(x - lake.x, z - lake.z) < 95) continue;
    dummy.position.set(x, y, z);
    dummy.rotation.y = Math.random() * Math.PI;
    const s = 0.7 + Math.random() * 0.8;
    dummy.scale.set(s, s * (0.8 + Math.random() * 0.6), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed++, dummy.matrix);
  }
  mesh.count = placed;
  mesh.userData.total = placed;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.frustumCulled = false;
  mesh.name = 'grass';
  if (game.state.worldV !== 2) trampleMeadow(mesh, game); // W148: keep the trample texture fresh while the meadow draws
  return mesh;
}

/** Thin the meadow without rebuilding it: blades are placed in random order, so a prefix is an even sample. */
export function setGrassDensity(grass: THREE.InstancedMesh, density: number): void {
  const total = (grass.userData.total as number | undefined) ?? grass.count;
  const d = Math.min(1, Math.max(0, density));
  // the sector culler (world2/sector-cull.ts) applies the density per visible cell
  grass.userData.density = d;
  grass.count = Math.max(0, Math.floor(total * d));
}

export function createTrees(game: Game, count: number): THREE.Group {
  const group = new THREE.Group();
  const florida = game.state.mapId === 'florida';
  const camp = game.state.camp;
  const lake = game.state.lake;

  // Trunks + opaque crowns (ghost crowns read as "stumps only" on phone)
  // Short trunks: landscape 844×390 third-person boom crops tall canopies off the top edge.
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 3.6, 6);
  // Large low crowns so Soft-GL landscape frames catch foliage (not trunk poles)
  const crownA = florida ? new THREE.SphereGeometry(2.1, 10, 8) : new THREE.ConeGeometry(2.0, 3.2, 8);
  const crownB = florida ? new THREE.SphereGeometry(1.7, 9, 7) : new THREE.SphereGeometry(1.85, 10, 8);
  const crownMid = florida
    ? new THREE.SphereGeometry(1.5, 9, 7)
    : new THREE.SphereGeometry(1.55, 10, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4a34, roughness: 0.95 });
  // Unlit crowns — soft-GL/SwiftShader crushed MeshStandard greens into near-black poles
  const crownMatA = new THREE.MeshBasicMaterial({
    color: florida ? 0x52c862 : 0x3fd84a,
  });
  const crownMatB = new THREE.MeshBasicMaterial({
    color: florida ? 0x68d870 : 0x55e068,
  });
  const crownMatMid = new THREE.MeshBasicMaterial({
    color: florida ? 0x5cc868 : 0x48d058,
  });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crownMeshA = new THREE.InstancedMesh(crownA, crownMatA, count);
  const crownMeshB = new THREE.InstancedMesh(crownB, crownMatB, count);
  const crownMeshMid = new THREE.InstancedMesh(crownMid, crownMatMid, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  let nA = 0;
  let nB = 0;
  let nMid = 0;

  const tryPlace = (x: number, z: number, scaleBias = 1, minCamp = 10) => {
    if (n >= count) return false;
    const distCamp = Math.hypot(x - camp.x, z - camp.z);
    if (distCamp < minCamp) return false;
    const y = game.heightAt(x, z);
    if (y < 5.5 || y > 22) return false;
    if (Math.hypot(x - lake.x, z - lake.z) < 98) return false;
    const s = (1.05 + Math.random() * 1.15) * scaleBias;
    dummy.position.set(x, y + 1.7 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(n, dummy.matrix);
    const bush = Math.random() < 0.22;
  // Volumetric crown stack (3 foliage layers) — sells depth without flat discs
    const baseY = y + (bush ? 2.45 : 2.65) * s;
    dummy.rotation.y = Math.random() * Math.PI;
    if (bush) {
      const sb = s * 1.05;
      dummy.position.y = baseY;
      dummy.scale.set(sb, sb * 0.95, sb);
      dummy.updateMatrix();
      crownMeshB.setMatrixAt(nB++, dummy.matrix);
      dummy.position.y = baseY + 0.55 * s;
      dummy.scale.set(sb * 0.85, sb * 0.8, sb * 0.85);
      dummy.updateMatrix();
      crownMeshMid.setMatrixAt(nMid++, dummy.matrix);
    } else {
      dummy.position.y = baseY;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      crownMeshA.setMatrixAt(nA++, dummy.matrix);
      dummy.position.y = baseY + 0.72 * s;
      dummy.scale.set(s * 0.9, s * 0.88, s * 0.9);
      dummy.updateMatrix();
      crownMeshMid.setMatrixAt(nMid++, dummy.matrix);
    }
    n++;
    return true;
  };

  // Guaranteed grove rings + view-cone thicket toward the lake
  const face = Math.atan2(lake.x - camp.x, lake.z - camp.z);
  const rings = [
    { r: 14, n: Math.min(16, count) },
    { r: 24, n: Math.min(20, Math.max(0, count - 16)) },
    { r: 38, n: Math.min(22, Math.max(0, count - 36)) },
    { r: 56, n: Math.min(24, Math.max(0, count - 58)) },
    { r: 78, n: Math.min(26, Math.max(0, count - 82)) },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.n && n < count; i++) {
      const ang = (i / ring.n) * Math.PI * 2;
      const jitter = ((i * 17) % 7) - 3;
      tryPlace(
        camp.x + Math.sin(ang) * (ring.r + jitter),
        camp.z + Math.cos(ang) * (ring.r + jitter * 0.7),
        1.05 + (i % 5) * 0.1,
      );
    }
  }
  // Showcase grove just outside tent pad — crowns readable in camp/lookTrees shots
  for (let i = 0; i < 8 && n < count; i++) {
    const ang = face - 0.9 + (i / 7) * 1.8;
    tryPlace(camp.x + Math.sin(ang) * (8.5 + (i % 3)), camp.z + Math.cos(ang) * (8.5 + (i % 3)), 1.35, 7.5);
  }
  // Extra thicket in the camera-forward cone
  for (let i = 0; i < 20 && n < count; i++) {
    const ang = face + (Math.random() - 0.5) * 1.4;
    const r = 18 + Math.random() * 55;
    tryPlace(camp.x + Math.sin(ang) * r, camp.z + Math.cos(ang) * r, 1.15 + Math.random() * 0.4);
  }
  // Extra fill random near camp
  const nearFill = Math.min(Math.floor(count * 0.2), Math.max(0, count - n));
  let placedNear = 0;
  let guard = 0;
  while (placedNear < nearFill && guard < nearFill * 40 && n < count) {
    guard++;
    const ang = Math.random() * Math.PI * 2;
    const r = 12 + Math.random() * 100;
    if (tryPlace(camp.x + Math.cos(ang) * r, camp.z + Math.sin(ang) * r, 0.9 + Math.random() * 0.45)) {
      placedNear++;
    }
  }

  // Second belt toward the lake meadow
  const midCount = Math.min(Math.floor(count * 0.25), count - n);
  guard = 0;
  let placedMid = 0;
  while (placedMid < midCount && guard < midCount * 25) {
    guard++;
    const t = Math.random();
    const x = camp.x + (lake.x - camp.x) * t + (Math.random() - 0.5) * 80;
    const z = camp.z + (lake.z - camp.z) * t + (Math.random() - 0.5) * 80;
    if (tryPlace(x, z)) placedMid++;
  }

  // Far forest fill
  guard = 0;
  while (n < count && guard < count * 25) {
    guard++;
    const x = (Math.random() - 0.5) * 1200;
    const z = (Math.random() - 0.5) * 1200;
    tryPlace(x, z, 0.9 + Math.random() * 0.5);
  }

  trunkMesh.count = n;
  crownMeshA.count = nA;
  crownMeshB.count = nB;
  crownMeshMid.count = nMid;
  trunkMesh.castShadow = true;
  for (const c of [crownMeshA, crownMeshB, crownMeshMid]) {
    c.castShadow = false;
    c.renderOrder = 2;
    c.instanceMatrix.needsUpdate = true;
    c.computeBoundingSphere();
    c.frustumCulled = false;
  }
  trunkMesh.instanceMatrix.needsUpdate = true;
  trunkMesh.computeBoundingSphere();
  trunkMesh.frustumCulled = false;
  // The crown meshes were constructed but never attached. Keep the fallback readable while GLBs load.
  group.add(trunkMesh, crownMeshA, crownMeshB, crownMeshMid);
  group.name = 'trees';
  return group;
}

/** Cattail / reed beds in patches along the lake shore. */
export function createReeds(game: Game, count: number): THREE.Group {
  const group = new THREE.Group();
  const lake = game.state.lake;
  const stemGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.4, 5);
  const tipGeo = new THREE.CapsuleGeometry(0.07, 0.28, 3, 6);
  const leafGeo = new THREE.PlaneGeometry(0.18, 1.1);
  leafGeo.translate(0, 0.55, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5a7a38, roughness: 0.95 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x6a9a42,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  applyWind(stemMat, { height: 0.7, amp: 0.3 });
  applyWind(tipMat, { height: 1, amp: 0.3, flat: true });
  applyWind(leafMat, { height: 1.1, amp: 0.42 });
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('gfx') !== '0' /* ==== LEAD ==== owner 2026-12-10 "integrate everything ChatGPT made": ON by default, ?gfx=0 restores the legacy spheres/cones */) for (const mat of [stemMat, tipMat, leafMat]) applyCoverFade(mat, 'reeds');
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, count);
  const tips = new THREE.InstancedMesh(tipGeo, tipMat, count);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, count * 2);
  const dummy = new THREE.Object3D();
  let n = 0;
  let leafN = 0;

  // A few dense beds around the shore (not full ring — "in some places")
  const beds = [
    { ang: 0.35, spread: 0.55, r: 93 },
    { ang: 1.9, spread: 0.45, r: 95 },
    { ang: 3.4, spread: 0.7, r: 92 },
    { ang: 4.8, spread: 0.5, r: 96 },
    { ang: 5.6, spread: 0.4, r: 91 },
  ];
  const perBed = Math.floor(count / beds.length);

  for (const bed of beds) {
    for (let i = 0; i < perBed && n < count; i++) {
      const ang = bed.ang + (Math.random() - 0.5) * bed.spread;
      const r = bed.r + (Math.random() - 0.5) * 8;
      const x = lake.x + Math.cos(ang) * r;
      const z = lake.z + Math.sin(ang) * r;
      const y = game.heightAt(x, z);
      // Keep reeds in the wet fringe
      if (Math.hypot(x - lake.x, z - lake.z) < 86 || Math.hypot(x - lake.x, z - lake.z) > 102) continue;
      const s = 0.75 + Math.random() * 0.7;
      dummy.position.set(x, y + 0.7 * s, z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.15);
      dummy.updateMatrix();
      stems.setMatrixAt(n, dummy.matrix);
      dummy.position.y = y + 1.35 * s;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      tips.setMatrixAt(n, dummy.matrix);
      for (let L = 0; L < 2 && leafN < count * 2; L++) {
        dummy.position.set(x, y + 0.15 * s, z);
        dummy.rotation.set(0.15, ang + L * 1.2 + Math.random(), 0.35 * (L ? 1 : -1));
        dummy.scale.set(s, s * (0.9 + Math.random() * 0.4), s);
        dummy.updateMatrix();
        leaves.setMatrixAt(leafN++, dummy.matrix);
      }
      n++;
    }
  }

  stems.count = n;
  tips.count = n;
  leaves.count = leafN;
  for (const m of [stems, tips, leaves]) {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.frustumCulled = false;
    m.castShadow = false;
  }
  group.add(stems, tips, leaves);
  group.name = 'reeds';
  return group;
}

/** Bushes, flowers, rocks, fallen logs — undergrowth that sells the forest. */
export function createUndergrowth(game: Game, quality: 'low' | 'medium' | 'high' | 'ultra'): THREE.Group {
  const group = new THREE.Group();
  group.name = 'undergrowth';
  const camp = game.state.camp;
  const lake = game.state.lake;
  const bushN = quality === 'ultra' ? 780 : quality === 'high' ? 520 : quality === 'medium' ? 220 : 72;
  const flowerN = quality === 'ultra' ? 1600 : quality === 'high' ? 1050 : quality === 'medium' ? 380 : 96;
  const rockN = quality === 'ultra' ? 260 : quality === 'high' ? 185 : quality === 'medium' ? 92 : 34;
  const logN = quality === 'ultra' ? 80 : quality === 'high' ? 58 : quality === 'medium' ? 26 : 10;
  const fernN = quality === 'ultra' ? 320 : quality === 'high' ? 220 : quality === 'medium' ? 90 : 0;

  const detailedPlants = typeof location !== 'undefined' && new URLSearchParams(location.search).get('gfx') !== '0' /* ==== LEAD ==== owner 2026-12-10 "integrate everything ChatGPT made": ON by default, ?gfx=0 restores the legacy spheres/cones */ && (quality === 'high' || quality === 'ultra');
  const bushGeo = detailedPlants ? shrubGeometry() : new THREE.SphereGeometry(0.55, 7, 5);
  const bushMat = new THREE.MeshStandardMaterial({ color: detailedPlants ? 0xffffff : 0x3d7a38, vertexColors: detailedPlants, side: detailedPlants ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.95 });
  applyWind(bushMat, { height: 0.55, amp: 0.13 });
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushN);
  const flowerGeo = new THREE.SphereGeometry(0.08, 5, 4);
  const flowerMat = new THREE.MeshBasicMaterial({ color: 0xe8a040 });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerN);
  const logGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.8, 7);
  logGeo.rotateZ(Math.PI / 2);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.95 });
  const logs = new THREE.InstancedMesh(logGeo, logMat, logN);
  const fernGeo = detailedPlants ? fernGeometry() : new THREE.ConeGeometry(0.35, 0.95, 5);
  const fernMat = new THREE.MeshStandardMaterial({ color: detailedPlants ? 0xffffff : 0x3a7038, vertexColors: detailedPlants, side: detailedPlants ? THREE.DoubleSide : THREE.FrontSide, roughness: 1, flatShading: true });
  applyWind(fernMat, { height: 0.48, amp: 0.2 });
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('gfx') !== '0' /* ==== LEAD ==== owner 2026-12-10 "integrate everything ChatGPT made": ON by default, ?gfx=0 restores the legacy spheres/cones */) for (const mat of [bushMat, fernMat]) applyCoverFade(mat, 'undergrowth');
  if (game.state.worldV !== 2) for (const m of [bushMat, fernMat, flowerMat]) applyTrodden(m); // W111: trodden ground stays bare (v1)
  const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernN);
  const dummy = new THREE.Object3D();

  const placeAround = (mesh: THREE.InstancedMesh, count: number, rMin: number, rMax: number, yLift: number) => {
    let n = 0;
    let guard = 0;
    while (n < count && guard < count * 20) {
      guard++;
      const ang = Math.random() * Math.PI * 2;
      const r = rMin + Math.random() * (rMax - rMin);
      const x = camp.x + Math.cos(ang) * r;
      const z = camp.z + Math.sin(ang) * r;
      const y = game.heightAt(x, z);
      if (y < 5.2 || y > 16) continue;
      if (Math.hypot(x - lake.x, z - lake.z) < 96) continue;
      dummy.position.set(x, y + yLift, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2);
      const s = 0.7 + Math.random() * 0.9;
      dummy.scale.set(s, s * (0.7 + Math.random() * 0.5), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.frustumCulled = false;
  };

  placeAround(bushes, bushN, 10, 160, 0.35);
  placeAround(flowers, flowerN, 8, 120, 0.12);
  placeAround(logs, logN, 18, 140, 0.2);
  if (fernN > 0) placeAround(ferns, fernN, 8, 130, 0.2);
  budgetUndergrowth([bushes, flowers, ...(fernN > 0 ? [ferns] : [])], camp.x, camp.z, quality); // ==== LIVEOPS ==== UNDERGROWTH-BUDGET: per-quality tri budget, near ring full, far ring thinned (?ugbudget=0 off)
  bushes.castShadow = true;
  if (fernN > 0) ferns.castShadow = false;
  group.add(bushes, flowers, logs, ...(fernN > 0 ? [ferns] : []));
  void attachGlbRocks(group, game, rockN * 2);
  return group;
}

export { createCampProps } from './camp';

/** Soft contact blob under feet (characters / animals). */
export function createBlobShadow(): THREE.Mesh {
  const geo = new THREE.CircleGeometry(0.55, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x1a2010,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'blob-shadow';
  m.renderOrder = 1;
  return m;
}

/**
 * WORLD W-A2: the ground must never vanish. If the terrain's shader failed to compile or link on this device (driver,
 * three.js upgrade, a bad patch), swap in a plain lit green material so the player still stands on visible ground
 * instead of the sky colour with grass floating in it. Cheap: one property lookup per frame, checked once per program.
 */
const terrainChecked = new WeakSet<object>();
export function ensureTerrainVisible(renderer: THREE.WebGLRenderer, mesh: THREE.Mesh): boolean {
  const mat = mesh.material as THREE.Material;
  if (!mat || mat.userData?.tfFallback) return false;
  const prog = (renderer.properties.get(mat) as { currentProgram?: { diagnostics?: { runnable: boolean } } }).currentProgram;
  if (!prog || terrainChecked.has(prog)) return false;
  terrainChecked.add(prog);
  if (prog.diagnostics?.runnable !== false) return false;
  console.warn('terrain shader failed to compile: plain ground fallback');
  const fb = new THREE.MeshLambertMaterial({ color: 0x6f8f4a });
  fb.userData.tfFallback = true;
  mesh.material = fb;
  return true;
}
