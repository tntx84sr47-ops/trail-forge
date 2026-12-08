/**
 * S-a135b8e — three small soft-yellow stars that turn above a dizzy creature's head (Family only; see dizzy-pose.ts).
 * One shared geometry and material; a little group per dizzy creature, removed when it stops being dizzy.
 */
import * as THREE from 'three';

const STAR_GEO = new THREE.OctahedronGeometry(0.09, 0);
const STAR_MAT = new THREE.MeshBasicMaterial({ color: 0xffe08a });
const N = 3;
const R = 0.32;

export class DizzyStars {
  private readonly groups = new Map<string, { g: THREE.Group; top: number }>();

  private readonly root: THREE.Object3D;

  constructor(root: THREE.Object3D) {
    this.root = root;
  }

  /** `t` < 0: not dizzy (its stars go). `body`: the creature's group (its height is measured once). */
  update(uid: string, body: THREE.Object3D, t: number, k = 1, height?: number): void {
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
      rec = { g, top };
      this.groups.set(uid, rec);
    }
    rec.g.position.set(body.position.x, body.position.y + rec.top + 0.15 * k, body.position.z);
    rec.g.scale.setScalar(k); // S-581f045: a boss's ring of stars is as big as the boss
    const e = Math.min(1, t / 0.3);
    rec.g.children.forEach((s, i) => {
      const a = t * 3.2 + (i * Math.PI * 2) / N;
      s.position.set(Math.cos(a) * R, Math.sin(a * 2) * 0.04, Math.sin(a) * R);
      s.rotation.y = t * 6;
      s.scale.setScalar(e);
    });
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
