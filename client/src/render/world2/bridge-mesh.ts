/**
 * Bridges that read as bridges (owner screenshot via LEAD, 2026-12-06): plank decks laid across two stringers, rails
 * on posts and piles down to the riverbed, or for stone roads a slab deck with parapets on stone piers. Material by
 * region: darker wood in the forest, weathered grey-brown by the coast and lake, stone in the ridge. Vertex-coloured
 * boxes merged into one geometry; the caller merges all bridges into one draw call.
 *
 * The deck top is at `y` (the height walkers stand on: water.ts walkGroundAt), so the hero stands on the planks, not in them.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/types.ts';
import { bridgeArt } from '../gfx/regional-crossings';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';

export type BridgeStyle = 'wood' | 'stone';

export interface BridgeSpec {
  x: number;
  z: number;
  /** Deck top height at the centre. */
  y: number;
  /** Deck top height at the two ends (along −/+); default `y` (level deck). */
  yEnds?: [number, number];
  /** Yaw of the deck's long axis (atan2(dx, dz)); along = (sin, cos). */
  yaw: number;
  length: number;
  width: number;
  style: BridgeStyle;
  /** Main colour (wood or stone). */
  tone: number;
  groundAt: (x: number, z: number) => number;
}

/** Bridge style and colour for a road surface and the region it is in. */
export function bridgeLook(surface: string, region: string): { style: BridgeStyle; tone: number } {
  if (surface === 'stone' || surface === 'stone_steps' || region === 'ridge') return { style: 'stone', tone: 0x8d8a82 };
  if (region === 'forest') return { style: 'wood', tone: 0x6c4c2e };
  if (region === 'lake' || region === 'lighthouse' || surface === 'boardwalk') return { style: 'wood', tone: 0x8e7d66 };
  return { style: 'wood', tone: 0x86613d };
}

const jitter = (base: THREE.Color, i: number, amt: number) => {
  const h = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  const k = 1 + ((h - Math.floor(h)) - 0.5) * 2 * amt;
  return new THREE.Color(base.r * k, base.g * k, base.b * k);
};

function bridgeGeometryBase(b: BridgeSpec): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const al = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
  const ac = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };
  const [y0, y1] = b.yEnds ?? [b.y, b.y];
  const L = b.length, W = b.width;
  /** Deck top at `t` metres along (−L/2 … L/2). */
  const deckY = (t: number) => {
    const u = Math.max(0, Math.min(1, t / L + 0.5));
    return y0 + (y1 - y0) * u;
  };
  const slope = Math.atan2(y1 - y0, L);
  const at = (t: number, s: number) => ({ x: b.x + al.x * t + ac.x * s, z: b.z + al.z * t + ac.z * s });
  const rotY = Math.atan2(al.x, al.z); // local +z along the deck, local +x across
  const base = new THREE.Color(b.tone);
  const dark = new THREE.Color(b.tone).multiplyScalar(0.72);
  /** Box of size (across, height, along) centred at (t, s) with its top/centre at height `cy`. */
  const box = (sx: number, sy: number, sz: number, t: number, s: number, cy: number, c: THREE.Color, pitch = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const p = at(t, s);
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, cy, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, rotY, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    const ng = g.toNonIndexed();
    g.dispose();
    const n = ng.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(ng);
  };
  const pile = (t: number, s: number, top: number, size: number, c: THREE.Color) => {
    const p = at(t, s);
    const bottom = b.groundAt(p.x, p.z) - 0.4;
    const h = top - bottom;
    if (h > 0.25) box(size, h, size, t, s, bottom + h / 2, c);
  };

  if (b.style === 'wood') {
    // planks across the deck (0.28 m, 4 cm gaps), each a slightly different shade
    const pitchStep = 0.32;
    const nP = Math.max(2, Math.floor(L / pitchStep));
    for (let i = 0; i < nP; i++) {
      const t = -L / 2 + (i + 0.5) * (L / nP);
      box(W, 0.08, (L / nP) - 0.04, t, 0, deckY(t) - 0.04, jitter(base, i, 0.09), slope);
    }
    // two stringers under the planks
    for (const s of [-(W / 2 - 0.45), W / 2 - 0.45]) box(0.2, 0.26, L, 0, s, (y0 + y1) / 2 - 0.08 - 0.13, dark, slope);
    // rails: posts every ~1.5 m, a top rail and a mid rail on each side
    const nPost = Math.max(2, Math.round(L / 1.5) + 1);
    for (const s of [-(W / 2 - 0.07), W / 2 - 0.07]) {
      for (let i = 0; i < nPost; i++) {
        const t = -L / 2 + 0.1 + (i * (L - 0.2)) / (nPost - 1);
        box(0.12, 1.0, 0.12, t, s, deckY(t) + 0.5, dark);
      }
      box(0.09, 0.1, L, 0, s, (y0 + y1) / 2 + 0.95, base, slope);
      box(0.07, 0.08, L, 0, s, (y0 + y1) / 2 + 0.5, base, slope);
    }
    // piles down to the riverbed at the ends and about every 3 m between
    const nPile = Math.max(2, Math.round(L / 3) + 1);
    for (let i = 0; i < nPile; i++) {
      const t = -L / 2 + 0.3 + (i * (L - 0.6)) / (nPile - 1);
      for (const s of [-(W / 2 - 0.45), W / 2 - 0.45]) pile(t, s, deckY(t) - 0.34, 0.22, dark);
    }
  } else {
    // stone: slab deck, parapet walls with a capping course, square piers at the ends and the middle
    const nS = Math.max(2, Math.round(L / 1.2));
    for (let i = 0; i < nS; i++) {
      const t = -L / 2 + (i + 0.5) * (L / nS);
      box(W, 0.3, L / nS - 0.03, t, 0, deckY(t) - 0.15, jitter(base, i, 0.07), slope);
    }
    for (const s of [-(W / 2 - 0.18), W / 2 - 0.18]) {
      box(0.36, 0.62, L, 0, s, (y0 + y1) / 2 + 0.31, dark, slope);
      box(0.44, 0.1, L, 0, s, (y0 + y1) / 2 + 0.67, base, slope);
    }
    for (const t of [-L / 2 + 0.6, 0, L / 2 - 0.6]) pile(t, 0, deckY(t) - 0.3, Math.min(1.4, W * 0.4), dark);
  }
  const g = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  g.deleteAttribute('uv');
  return g;
}

// ==== LEAD begin: ChatGPT regional bridge art (gfx/regional-crossings), ?bridgeart=0 keeps the plain boxes ====
const bridgeArtOn = () => typeof location === 'undefined' || !/[?&]bridgeart=0/.test(location.search);
/** Art bridge in world space, or null when it does not apply (too long, error). */
function bridgeGeometryArt(b: BridgeSpec): THREE.BufferGeometry | null {
  if (b.length > 40 || b.length < 2) return null;
  try {
    const region = b.style === 'stone' ? 'ridge' : b.tone === 0x6c4c2e ? 'forest' : b.tone === 0x8e7d66 ? 'lake' : 'meadow';
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw);
    const g = bridgeArt({
      region, length: b.length, width: b.width, yEnds: b.yEnds ?? [b.y, b.y], detail: 'near',
      // local x across, z along -> world
      groundAt: (lx, lz) => b.groundAt(b.x + sy * lz + cy * lx, b.z + cy * lz - sy * lx),
    });
    g.rotateY(b.yaw);
    g.translate(b.x, 0, b.z);
    g.deleteAttribute('uv');
    if (!g.attributes.color || !g.attributes.normal) { g.dispose(); return null; }
    return g;
  } catch { return null; }
}

export function bridgeGeometry(b: BridgeSpec): THREE.BufferGeometry {
  return (bridgeArtOn() ? bridgeGeometryArt(b) : null) ?? bridgeGeometryBase(b);
}
// ==== LEAD end ====

let w2cache: { key: string; ctx: HeightContext } | null = null;
/** Where the chapter-1 bridge was built last (e2e reads it as window.__tfStoryBridge). */
export const storyBridgeStats: { x: number; z: number; yaw: number; length: number; y: number } = { x: NaN, z: NaN, yaw: 0, length: 0, y: NaN };
if (typeof window !== 'undefined') (window as unknown as { __tfStoryBridge?: unknown }).__tfStoryBridge = storyBridgeStats;

/**
 * The chapter-1 bridge over the quiet stream. In v2 it is the crossing the world model holds (deck height and span
 * over the real river; walkers stand on that deck, water.ts). In v1 (no rivers) a straight span across the story
 * stream, ramped between its two banks and never below the ground.
 */
export function storyBridgeGeometry(state: GameState, heightAt: (x: number, z: number) => number): THREE.BufferGeometry {
  if (state.worldV === 2) {
    const key = `${state.seed}|${state.mapId}`;
    if (w2cache?.key !== key) w2cache = { key, ctx: createHeightContext(state.seed, state.mapId, 2) };
    const w = w2cache.ctx.world2!;
    const b = w.bridges.find((q) => q.surface === 'bridge_or_ferry');
    if (b) {
      const look = bridgeLook('bridge', w.regionAt(b.x, b.z).id);
      Object.assign(storyBridgeStats, { x: b.x, z: b.z, yaw: b.yaw, length: b.length, y: b.y });
      return bridgeGeometry({ x: b.x, z: b.z, y: b.y, yaw: b.yaw, length: b.length, width: Math.max(2.6, b.width - 0.8), ...look, groundAt: heightAt });
    }
  }
  const s = state.story.sites.stream;
  const yaw = Math.atan2(-s.dz, s.dx); // across the stream
  const L = 9;
  const al = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const end = (k: number) => heightAt(s.x + al.x * k * (L / 2), s.z + al.z * k * (L / 2)) + 0.1;
  const yEnds: [number, number] = [end(-1), end(1)];
  // never below the ground between the banks
  let lift = 0;
  for (let t = -L / 2; t <= L / 2; t += 0.5) {
    const deck = yEnds[0] + (yEnds[1] - yEnds[0]) * (t / L + 0.5);
    lift = Math.max(lift, heightAt(s.x + al.x * t, s.z + al.z * t) + 0.08 - deck);
  }
  Object.assign(storyBridgeStats, { x: s.x, z: s.z, yaw, length: L, y: (yEnds[0] + yEnds[1]) / 2 + lift });
  return bridgeGeometry({ x: s.x, z: s.z, y: (yEnds[0] + yEnds[1]) / 2 + lift, yEnds: [yEnds[0] + lift, yEnds[1] + lift], yaw, length: L, width: 2.6, ...bridgeLook('bridge', 'meadow'), groundAt: heightAt });
}
