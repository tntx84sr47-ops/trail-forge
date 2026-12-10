/**
 * W5a — the paddock fence round every stable's pasture (shared/world/pasture.ts): round posts and two split rails,
 * a gate gap toward the stable. One merged mesh per stable, built once (stables never move); drawn within 220 m.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import { stables } from '@shared/world/stables.ts';
import { PASTURE, pastureFence } from '@shared/world/pasture.ts';

import { pastureArtGeometry, artRegion } from './crossings-live'; // ==== LEAD ====

const DRAW_M = 220;

export class PastureView {
  readonly group = new THREE.Group();
  readonly stats = { paddocks: 0, posts: 0, rails: 0, shown: 0 };
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a5a36, roughness: 0.95 });
  private artMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, metalness: 0.02 });
  private built = new Map<string, THREE.Mesh>();
  private ctx: HeightContext | null = null;
  private key = '';

  private context(game: Game): HeightContext {
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (!this.ctx || key !== this.key) {
      this.key = key;
      this.ctx = createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1);
      for (const m of this.built.values()) {
        this.group.remove(m);
        m.geometry.dispose();
      }
      this.built.clear();
      this.stats.posts = this.stats.rails = 0;
    }
    return this.ctx;
  }

  update(game: Game): void {
    const st = game.state;
    if (!st.horseLife?.stables?.length) return;
    const c = this.context(game);
    const p = st.player.position;
    let shown = 0;
    for (const s of stables(st)) {
      let m = this.built.get(s.id);
      if (!m) {
        m = this.build(pastureFence(s, c), c);
        m.name = `pasture:${s.id}`;
        this.built.set(s.id, m);
        this.group.add(m);
      }
      const near = Math.hypot(m.userData.cx - p.x, m.userData.cz - p.z) < DRAW_M;
      m.visible = near;
      if (near) shown++;
    }
    this.stats.paddocks = this.built.size;
    this.stats.shown = shown;
  }

  private build(f: ReturnType<typeof pastureFence>, c: HeightContext): THREE.Mesh {
    // ==== LEAD begin: ChatGPT paddock art (?crossart=0 off) ====
    const art = pastureArtGeometry(f.posts, artRegion(c.world2?.regionAt(f.cx, f.cz).id));
    if (art) {
      this.stats.posts += f.posts.length;
      this.stats.rails += f.posts.filter((q) => q.rail).length;
      const am = new THREE.Mesh(art, this.artMat);
      am.castShadow = true;
      am.receiveShadow = true;
      am.userData.cx = f.cx;
      am.userData.cz = f.cz;
      return am;
    }
    // ==== LEAD end ====
    const parts: THREE.BufferGeometry[] = [];
    const n = f.posts.length;
    for (let i = 0; i < n; i++) {
      const a = f.posts[i]!;
      const post = new THREE.CylinderGeometry(0.07, 0.09, PASTURE.postH, 6);
      post.translate(a.x, a.y + PASTURE.postH / 2 - 0.05, a.z);
      parts.push(post);
      this.stats.posts++;
      if (!a.rail) continue;
      const b = f.posts[(i + 1) % n]!;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const pitch = Math.atan2(b.y - a.y, len);
      for (const h of PASTURE.rails) {
        const rail = new THREE.BoxGeometry(0.07, 0.11, len + 0.12);
        rail.rotateX(-pitch);
        rail.rotateY(yaw);
        rail.translate((a.x + b.x) / 2, (a.y + b.y) / 2 + h, (a.z + b.z) / 2);
        parts.push(rail);
      }
      this.stats.rails++;
    }
    const g = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
    for (const q of parts) q.dispose();
    const m = new THREE.Mesh(g, this.wood);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.cx = f.cx;
    m.userData.cz = f.cz;
    return m;
  }
}
