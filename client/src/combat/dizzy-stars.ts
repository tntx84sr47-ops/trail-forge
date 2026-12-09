/**
 * S-a135b8e — three small soft-yellow stars that turn above a dizzy creature's head (Family only; see dizzy-pose.ts).
 * One shared geometry and material; a little group per dizzy creature, removed when it stops being dizzy.
 * S-a94c516: each hit landed while dizzy adds one small warm-gold star on an outer ring (up to HIT_MAX), turning the
 * other way, so a child sees the hits count up over the boss's head. They pop in (0.2 s) and go with the ring.
 * S-cc5e354: on Low graphics (Profile.soft) the stars are bigger and brighter (star-boost.ts).
 */
import * as THREE from 'three';
import { gfx } from '../render/quality';
import { starLook, STAR_COLOR, STAR_COLOR_LOW, HIT_COLOR, HIT_COLOR_LOW } from './star-boost';

const STAR_GEO = new THREE.OctahedronGeometry(0.09, 0);
const STAR_MAT = new THREE.MeshBasicMaterial({ color: STAR_COLOR });
const STAR_MAT_LOW = new THREE.MeshBasicMaterial({ color: STAR_COLOR_LOW, toneMapped: false }); // S-cc5e354
const N = 3;
const R = 0.32;
const HIT_GEO = new THREE.OctahedronGeometry(0.07, 0);
const HIT_MAT = new THREE.MeshBasicMaterial({ color: HIT_COLOR }); // warm gold: reads apart from the pale dizzy stars and the sky
const HIT_MAT_LOW = new THREE.MeshBasicMaterial({ color: HIT_COLOR_LOW, toneMapped: false }); // S-cc5e354
export const HIT_MAX = 10;
const HIT_R = 0.5;
export const dizzyStarStats = { hitStars: 0, low: false, scale: 1 };

export class DizzyStars {
  private readonly groups = new Map<string, { g: THREE.Group; top: number; hits: THREE.Mesh[]; born: number[] }>();

  private readonly root: THREE.Object3D;

  constructor(root: THREE.Object3D) {
    this.root = root;
  }

  /** `t` < 0: not dizzy (its stars go). `body`: the creature's group (its height is measured once). */
  update(uid: string, body: THREE.Object3D, t: number, k = 1, height?: number, hits = 0): void {
    let rec = this.groups.get(uid);
    if (t < 0) {
      if (rec) {
        this.root.remove(rec.g);
        this.groups.delete(uid);
      }
      return;
    }
    if (!rec) {
      const box = new THREE.Box3().setFromObject(body);
      const top = height ?? (Number.isFinite(box.max.y) ? Math.max(0.6, box.max.y - body.position.y) : 1); // S-581f045: a boss gives its body height (its meter ring sits higher)
      const g = new THREE.Group();
      for (let i = 0; i < N; i++) g.add(new THREE.Mesh(STAR_GEO, STAR_MAT));
      g.name = 'b1DizzyStars';
      this.root.add(g);
      rec = { g, top, hits: [], born: [] };
      this.groups.set(uid, rec);
    }
    rec.g.position.set(body.position.x, body.position.y + rec.top + 0.15 * k, body.position.z);
    rec.g.scale.setScalar(k); // S-581f045: a boss's ring of stars is as big as the boss
    const look = starLook(gfx.p); // S-cc5e354
    dizzyStarStats.low = look.low;
    dizzyStarStats.scale = look.scale;
    const e = Math.min(1, t / 0.3);
    const starMat = look.low ? STAR_MAT_LOW : STAR_MAT;
    const hitMat = look.low ? HIT_MAT_LOW : HIT_MAT;
    rec.g.children.forEach((s, i) => {
      if (s.name === 'b1DizzyHitStar') return;
      (s as THREE.Mesh).material = starMat;
      const a = t * 3.2 + (i * Math.PI * 2) / N;
      s.position.set(Math.cos(a) * R, Math.sin(a * 2) * 0.04, Math.sin(a) * R);
      s.rotation.y = t * 6;
      s.scale.setScalar(e * look.scale);
    });
    // S-a94c516: one small star per hit while dizzy
    const want = Math.max(0, Math.min(HIT_MAX, Math.floor(hits)));
    while (rec.hits.length < want) {
      const m = new THREE.Mesh(HIT_GEO, HIT_MAT);
      m.name = 'b1DizzyHitStar';
      rec.g.add(m);
      rec.hits.push(m);
      rec.born.push(t);
      dizzyStarStats.hitStars++;
    }
    const n = rec.hits.length;
    rec.hits.forEach((s, i) => {
      const a = -t * 2.2 + (i * Math.PI * 2) / Math.max(n, 3);
      s.position.set(Math.cos(a) * HIT_R, 0.08 + Math.sin(a * 3) * 0.03, Math.sin(a) * HIT_R);
      s.rotation.y = -t * 5;
      s.material = hitMat;
      s.scale.setScalar(Math.min(1, Math.max(0, (t - rec!.born[i]) / 0.2)) * e * look.scale);
    });
  }

  /** Small hit stars over a creature now (for tests / e2e). */
  hitCount(uid: string): number {
    return this.groups.get(uid)?.hits.length ?? 0;
  }

  /** Drop the stars of creatures that are gone. */
  keep(alive: ReadonlySet<string>): void {
    for (const [uid, rec] of this.groups) if (!alive.has(uid)) {
      this.root.remove(rec.g);
      this.groups.delete(uid);
    }
  }

  get count(): number {
    return this.groups.size;
  }

  dispose(): void {
    for (const { g } of this.groups.values()) this.root.remove(g);
    this.groups.clear();
  }
}
