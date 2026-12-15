/**
 * WQ4 A2 — roadside sights drawn (shared/world/roadside.ts): a waymarker post with a sign board, and beside it a stone
 * spring basin with water or a plank bench. Built once per world (v2 only) from the same pure placement the rules use.
 * S-55978ea: every sight of the world is baked into ONE opaque mesh + ONE water mesh (2 draw calls anywhere). Before, each
 * sight within 140 m was its own call and each spring's water another, so the frame grew as you travelled (W23 gate: WORLD
 * 25/22 at the v2 camp, 7 of them roadside). The whole set is a few tens of thousands of vertices, cheaper than the calls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticProp } from './static-merge';
import type { Game } from '@shared/types.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import { roadsideSights } from '@shared/world/roadside.ts';
import { v1Sights, v1VillagesOf } from '@shared/world/v1-wayside.ts'; // W108 V1-WAYSIDE
import { animationGround } from '../../actors/grounding';

let ctxKey = '';
let ctx: HeightContext | null = null;
/** The v2 terrain context of this world (cached per seed + map; null in v1). */
export function roadsideCtx(game: Game): HeightContext | null {
  const st = game.state;
  if (st.worldV !== 2) return null;
  const key = `${st.seed}|${st.mapId}`;
  if (key !== ctxKey) {
    ctxKey = key;
    ctx = createHeightContext(st.seed, st.mapId, 2);
  }
  return ctx;
}

export class RoadsideView {
  readonly group = new THREE.Group();
  readonly stats: { sights: number; spots: { id: string; x: number; z: number; yaw: number; kind: string }[]; calls: number; verts: number } = { sights: 0, spots: [], calls: 0, verts: 0 };
  private built = '';
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 });
  private board = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.9 });
  private stone = new THREE.MeshStandardMaterial({ color: 0x8a8a82, roughness: 1 });
  private water = new THREE.MeshStandardMaterial({ color: 0x4f86a0, roughness: 0.15, metalness: 0.1 });

  /** W108: the v1 wayside context (cached per seed + map); ?wayside=0 off. */
  private v1Ctx: { key: string; c: HeightContext } | null = null;
  private noV1 = /[?&]wayside=0/.test(globalThis.location?.search ?? '');

  update(game: Game): void {
    const st0 = game.state;
    let c = roadsideCtx(game);
    let v1 = false;
    if (!c && st0.worldV !== 2 && !this.noV1) {
      const k1 = `1|${st0.seed}|${st0.mapId}`;
      if (this.v1Ctx?.key !== k1) this.v1Ctx = { key: k1, c: createHeightContext(st0.seed, st0.mapId, 1) };
      c = this.v1Ctx.c;
      v1 = true;
    }
    const key = !c ? 'none' : v1 ? `${this.v1Ctx!.key}|${(st0.villages ?? []).map((v) => v.id).join()}` : ctxKey;
    if (key === this.built) return;
    this.built = key;
    this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); // the old world's bake
    this.group.clear();
    this.stats.sights = 0;
    this.stats.spots = [];
    if (!c) return;
    const post = new THREE.CylinderGeometry(0.08, 0.1, 1.9, 6);
    const sign = new THREE.BoxGeometry(0.9, 0.32, 0.05);
    const ring = new THREE.TorusGeometry(0.55, 0.16, 6, 12);
    const pool = new THREE.CircleGeometry(0.5, 12);
    const seat = new THREE.BoxGeometry(1.4, 0.07, 0.38);
    const leg = new THREE.BoxGeometry(0.08, 0.42, 0.32);
    const all = new THREE.Group();
    all.name = 'rs-all'; // draw-budget: Group[rs…] → WORLD
    const sights = v1 ? v1Sights(c, st0.seed, v1VillagesOf(st0)) : roadsideSights(c);
    // W108: on v1 stand on the DRAWN ground (coarse grid / near patch), a little sunk so no leg floats
    const ground = v1 ? animationGround() : undefined;
    for (const s of sights) {
      const g = new THREE.Group();
      g.position.set(s.x, ground ? Math.min(s.y, ground.heightAt(s.x, s.z)) - 0.06 : s.y, s.z);
      g.rotation.y = s.yaw;
      const p = new THREE.Mesh(post, this.wood);
      p.position.y = 0.95;
      const b = new THREE.Mesh(sign, this.board);
      b.position.set(0, 1.6, 0.06);
      g.add(p, b);
      const side = new THREE.Group();
      side.position.set(1.3, 0, -0.4);
      if (s.kind === 'spring') {
        const r = new THREE.Mesh(ring, this.stone);
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.16;
        const w = new THREE.Mesh(pool, this.water);
        w.rotation.x = -Math.PI / 2;
        w.position.y = 0.2;
        side.add(r, w);
      } else {
        const st = new THREE.Mesh(seat, this.wood);
        st.position.y = 0.45;
        side.add(st);
        for (const x of [-0.55, 0.55]) {
          const l = new THREE.Mesh(leg, this.wood);
          l.position.set(x, 0.21, 0);
          side.add(l);
        }
      }
      g.add(side);
      g.name = s.id;
      all.add(g);
    }
    // S-55978ea: all spring water → one mesh with its own glossy material (the bake would round it into a dull class) …
    all.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(all.matrixWorld).invert();
    const pools: THREE.Mesh[] = [];
    all.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material === this.water) pools.push(o as THREE.Mesh); });
    const wg = pools.map((m) => m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
    for (const m of pools) m.removeFromParent();
    const wm = wg.length ? mergeGeometries(wg, false) : null;
    for (const g of wg) g.dispose();
    // … and all posts, boards, benches and stone rings → one baked mesh
    mergeStaticProp(all);
    for (const g of [...all.children]) if (!(g as THREE.Mesh).isMesh) g.removeFromParent(); // the emptied per-sight groups
    if (wm) {
      const water = new THREE.Mesh(wm, this.water);
      water.name = 'rs-water';
      all.add(water);
    }
    this.group.add(all);
    this.stats.sights = sights.length;
    this.stats.spots = sights.map((q) => ({ id: q.id, x: q.x, z: q.z, yaw: q.yaw, kind: q.kind }));
    this.stats.calls = all.children.filter((m) => (m as THREE.Mesh).isMesh).length;
    this.stats.verts = all.children.reduce((n, m) => n + ((m as THREE.Mesh).geometry?.attributes.position?.count ?? 0), 0);
    for (const gg of [post, sign, ring, pool, seat, leg]) gg.dispose();
  }
}

/** W10's per-sight draw distance; S-55978ea bakes every sight into one mesh, so nothing is culled by it any more. */
export const ROADSIDE_DRAW_M = 140;
