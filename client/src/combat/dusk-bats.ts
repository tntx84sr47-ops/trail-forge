/**
 * DUSK-BATS (COMBAT, claude5) — ambient bats hunting at dusk over water and round the lights (model:
 * shared/combat/dusk-bats-model.ts). Three InstancedMeshes (body with ears; left and right scalloped wings hinged at
 * the shoulders), unlit near-black so they read against the sky; the wings beat up and down, the bank rolls the bat in
 * its turns. Haunts come
 * from NIGHT-LIFE (its lights and its shore places). `?bats=0` off.
 */
import * as THREE from 'three';
import { BAT, bats, batActivity, type Bat, type Haunt } from '@shared/combat/dusk-bats-model.ts';

/** QA (`__tfB1.bats`): bats drawn, activity, haunts used, the first bats' places. */
export const duskBatStats = { off: false, n: 0, act: 0, haunts: 0, at: [] as number[][] };

const off = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('bats') === '0';

type Part = 'body' | 'left' | 'right';

/** One part of a bat seen from below, nose +z, span 1 (scaled by BAT.span); a wing is hinged at its shoulder x = 0. */
function batGeometry(part: Part): THREE.BufferGeometry {
  const v: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => v.push(a[0], 0, a[1], b[0], 0, b[1], c[0], 0, c[1]);
  if (part === 'body') {
    // body + head + ears
    const body = [[0, 0.16], [0.035, 0.1], [0.045, 0.0], [0.025, -0.13], [0, -0.16], [-0.025, -0.13], [-0.045, 0.0], [-0.035, 0.1]];
    for (let i = 1; i < body.length - 1; i++) tri(body[0], body[i], body[i + 1]);
    tri([0.012, 0.13], [0.04, 0.2], [0.035, 0.11]);
    tri([-0.012, 0.13], [-0.035, 0.11], [-0.04, 0.2]);
  } else {
    // leading edge to the wrist and tip, a scalloped trailing edge between the finger bones
    const s = part === 'left' ? 1 : -1;
    const w = [[0, 0.06], [0.18, 0.12], [0.46, 0.02], [0.34, -0.07], [0.26, -0.03], [0.16, -0.1], [0.08, -0.05], [0, -0.09]].map(([x, z]) => [x * s, z]);
    const c = [0, 0];
    for (let i = 0; i < w.length - 1; i++) (s > 0 ? tri(c, w[i], w[i + 1]) : tri(c, w[i + 1], w[i]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

class DuskBats {
  private parts: Record<Part, THREE.InstancedMesh> | null = null;
  private readonly list: Bat[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly w = new THREE.Matrix4();
  private readonly hinge = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  attach(scene: THREE.Object3D): void {
    if (this.parts || typeof document === 'undefined') return;
    duskBatStats.off = off();
    if (duskBatStats.off) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0x0c0a10, side: THREE.DoubleSide, fog: true });
    const mk = (part: Part): THREE.InstancedMesh => {
      const im = new THREE.InstancedMesh(batGeometry(part), mat, BAT.max);
      im.name = `dusk-bats-${part}`;
      im.frustumCulled = false;
      im.count = 0;
      im.visible = false;
      scene.add(im);
      return im;
    };
    this.parts = { body: mk('body'), left: mk('left'), right: mk('right') };
  }

  /** Every frame from NIGHT-LIFE: time of day, rain, haunts (nearest first). */
  frame(tod: number, rain: boolean, haunts: readonly Haunt[]): void {
    const act = batActivity(tod, rain);
    duskBatStats.act = Math.round(act * 100) / 100;
    duskBatStats.haunts = haunts.length;
    duskBatStats.at.length = 0;
    const P = this.parts;
    if (!P) return;
    bats(haunts, act, performance.now() / 1000, this.list);
    let n = 0;
    for (const b of this.list) {
      this.e.set(0, b.yaw, b.bank);
      this.q.setFromEuler(this.e);
      this.s.setScalar(BAT.span * 1.3);
      this.p.set(b.x, b.y, b.z);
      this.m.compose(this.p, this.q, this.s);
      P.body.setMatrixAt(n, this.m);
      // the wing beat: up to ~55° above the body on the upstroke, ~45° below on the downstroke
      const ang = b.flap > 0 ? b.flap * 0.95 : b.flap * 0.8;
      this.hinge.makeRotationZ(ang);
      P.left.setMatrixAt(n, this.w.multiplyMatrices(this.m, this.hinge));
      this.hinge.makeRotationZ(-ang);
      P.right.setMatrixAt(n, this.w.multiplyMatrices(this.m, this.hinge));
      n++;
      if (duskBatStats.at.length < 3) duskBatStats.at.push([Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, Math.round(b.z * 10) / 10]);
    }
    for (const im of [P.body, P.left, P.right]) {
      im.count = n;
      im.visible = n > 0;
      if (n) im.instanceMatrix.needsUpdate = true;
    }
    duskBatStats.n = n;
  }
}

export const duskBats = new DuskBats();
