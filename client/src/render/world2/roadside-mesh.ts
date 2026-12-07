/**
 * WQ4 A2 — roadside sights drawn (shared/world/roadside.ts): a waymarker post with a sign board, and beside it a stone
 * spring basin with water or a plank bench. Built once per world (v2 only) from the same pure placement the rules use.
 */
import * as THREE from 'three';
import { mergeStaticProp } from './static-merge';
import type { Game } from '@shared/types.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import { roadsideSights } from '@shared/world/roadside.ts';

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
  readonly stats: { sights: number; spots: { id: string; x: number; z: number; yaw: number; kind: string }[] } = { sights: 0, spots: [] };
  private built = '';
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 });
  private board = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.9 });
  private stone = new THREE.MeshStandardMaterial({ color: 0x8a8a82, roughness: 1 });
  private water = new THREE.MeshStandardMaterial({ color: 0x4f86a0, roughness: 0.15, metalness: 0.1 });

  update(game: Game): void {
    const c = roadsideCtx(game);
    const key = c ? ctxKey : 'none';
    if (key === this.built) {
      this.cull(game.state.player.position);
      return;
    }
    this.built = key;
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
    for (const s of roadsideSights(c)) {
      const g = new THREE.Group();
      g.position.set(s.x, s.y, s.z);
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
      mergeStaticProp(g); // W10: post, board and bench / spring ring in one draw call (the water stays its own)
      g.name = s.id;
      this.group.add(g);
    }
    this.stats.sights = this.group.children.length;
    this.stats.spots = roadsideSights(c).map((q) => ({ id: q.id, x: q.x, z: q.z, yaw: q.yaw, kind: q.kind }));
    this.cull(game.state.player.position);
  }

  /**
   * W10: a waymarker is a 2 m post — past ROADSIDE_DRAW_M it is a few pixels, yet each one was a draw call wherever it
   * stood on the map (frustum culling only). Hide the far ones, with a 15 % band so one at the edge does not blink.
   */
  private cull(p: { x: number; z: number }): void {
    for (const g of this.group.children) {
      const d = Math.hypot(g.position.x - p.x, g.position.z - p.z);
      if (g.visible ? d > ROADSIDE_DRAW_M * 1.15 : d < ROADSIDE_DRAW_M) g.visible = !g.visible;
    }
  }
}

export const ROADSIDE_DRAW_M = 140;
