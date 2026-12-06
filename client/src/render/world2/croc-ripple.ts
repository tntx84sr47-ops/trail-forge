/**
 * A ripple ring on the water where a crocodile slips in (owner request via LEAD, 2026-12-06). Watches the animals for a
 * croc / alligator whose clip turns to 'swim' and grows a fading ring there for 1.6 s. At most 6 rings, one shared
 * geometry; no new sound.
 */
import * as THREE from 'three';
import type { AnimalState } from '@shared/index.ts';

const LIFE = 1.6;
const MAX = 6;

export class CrocRipples {
  readonly group = new THREE.Group();
  readonly stats = { rings: 0, waterY: NaN };
  private last = new Map<string, string>();
  private live: { m: THREE.Mesh; t: number }[] = [];
  private geo = new THREE.RingGeometry(0.82, 1, 40);

  update(animals: AnimalState[], waterY: number, dt: number): void {
    this.stats.waterY = waterY;
    for (const a of animals) {
      if (a.kind !== 'crocodile' && a.kind !== 'alligator') continue;
      const prev = this.last.get(a.id);
      if (prev !== undefined && prev !== 'swim' && a.anim === 'swim') this.spawn(a.x, waterY + 0.03, a.z);
      this.last.set(a.id, a.anim);
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const r = this.live[i]!;
      r.t += dt;
      const k = r.t / LIFE;
      if (k >= 1) {
        this.group.remove(r.m);
        (r.m.material as THREE.Material).dispose();
        this.live.splice(i, 1);
        continue;
      }
      const s = 0.6 + k * 3.2;
      r.m.scale.set(s, s, s);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    }
  }

  private spawn(x: number, y: number, z: number): void {
    if (this.live.length >= MAX) {
      const old = this.live.shift()!;
      this.group.remove(old.m);
      (old.m.material as THREE.Material).dispose();
    }
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: 0xe8f2f4, transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.renderOrder = 3;
    this.group.add(m);
    this.live.push({ m, t: 0 });
    this.stats.rings++;
  }
}
