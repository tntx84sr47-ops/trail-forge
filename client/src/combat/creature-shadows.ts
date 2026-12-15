/**
 * CREATURE-SHADOWS — a soft ground shadow under every creature and boss (model: shared/combat/creature-shadow-model.ts).
 * ONE InstancedMesh of soft radial decals (≤ CSHADOW.max, 0 draws when none), laid on the terrain slope, tinted dark,
 * faded per instance. mob-render and boss-render each refill their own bucket every frame (`frame` + `put`), then
 * `flush` writes both into the mesh. `?cshadow=0` = off.
 */
import * as THREE from 'three';
import { CSHADOW, creatureShadow, creatureShadowsOff, footprintOf, rangeFade, type SunIn } from '@shared/combat/creature-shadow-model.ts';
import { sunVec } from '../render/rainbow-model.ts';
import { snowShadowAlpha } from '@shared/combat/lair-trails.ts'; // LAIR-COMPASS: darker on snow
import { coverAt } from '../render/snowline-model.ts';
import { snowUniform } from '../render/snowline.ts';

export const creatureShadowStats = { dbg: [] as number[], drawn: 0, mob: 0, boss: 0, air: 0, snow: 0, sunK: 0, off: false, last: [] as number[] };

type Src = 'mob' | 'boss';
interface Put { x: number; y: number; z: number; nx: number; ny: number; nz: number; s: NonNullable<ReturnType<typeof creatureShadow>>; a: number }

function softTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.8, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const v3 = (o: THREE.Object3D | undefined): [number, number, number] | undefined => (o ? [o.position.x, o.position.y, o.position.z] : undefined);

export class CreatureShadows {
  private mesh: THREE.InstancedMesh | null = null;
  private readonly fade = new THREE.InstancedBufferAttribute(new Float32Array(CSHADOW.max), 1);
  private readonly geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly buckets: Record<Src, Put[]> = { mob: [], boss: [] };
  private readonly feet = new Map<string, { length: number; width: number; height: number }>();
  private heightAt: (x: number, z: number) => number = () => 0;
  private water: () => number = () => -1e9;
  private sun: SunIn = { x: 0, y: 1, z: 0, weather: 'clear' };
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly qy = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly n = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  /** Once, from a renderer's constructor: the scene and the ground. */
  attach(scene: THREE.Scene, heightAt: (x: number, z: number) => number): void {
    if (this.mesh || typeof document === 'undefined') return;
    this.heightAt = heightAt;
    if (creatureShadowsOff(location.search)) {
      creatureShadowStats.off = true;
      return;
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0x141a12, map: softTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aFade;\nvarying float vFade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFade = aFade;');
      sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vFade;');
    };
    mat.customProgramCacheKey = () => 'tf-creature-shadows';
    this.geo.setAttribute('aFade', this.fade);
    this.mesh = new THREE.InstancedMesh(this.geo, mat, CSHADOW.max);
    this.mesh.name = 'creature-shadows';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  /** The water line (a body over water casts no ground shadow). */
  bindWater(fn: () => number): void {
    this.water = fn;
  }

  /** Start a renderer's frame: its old bucket goes, the sun is read from the time of day and the weather. */
  frame(src: Src, timeOfDay: number, weather: string | undefined): void {
    this.buckets[src].length = 0;
    const s = sunVec(timeOfDay);
    this.sun = { x: s.x, y: s.y, z: s.z, weather };
  }

  /**
   * One body: `key` caches its footprint (by kind), `sockets` its model sockets (mouth / tail / eyes), `bodyY` the
   * world height of its feet now (group position), `cam` the camera.
   */
  put(src: Src, key: string, sockets: Record<string, THREE.Object3D> | undefined, fallbackH: number, x: number, bodyY: number, z: number, yaw: number, cam: { x: number; z: number }): void {
    if (!this.mesh) return;
    const d = Math.hypot(x - cam.x, z - cam.z);
    const rf = rangeFade(d);
    if (rf <= 0) return;
    const gy = this.heightAt(x, z);
    if (gy < this.water()) return; // over water: no ground to fall on
    let f = this.feet.get(key);
    if (!f) {
      f = footprintOf({ mouth: v3(sockets?.mouth), tail: v3(sockets?.tail), eyes: v3(sockets?.eyes) }, fallbackH);
      this.feet.set(key, f);
    }
    const air = Math.max(0, bodyY - gy);
    const s = creatureShadow({ ...f, yaw, air }, this.sun);
    if (!s || s.alpha <= 0.01) return;
    const sx = x + s.dx, sz = z + s.dz;
    const e = 0.6;
    const ddx = this.heightAt(sx + e, sz) - this.heightAt(sx - e, sz);
    const ddz = this.heightAt(sx, sz + e) - this.heightAt(sx, sz - e);
    this.n.set(-ddx, 2 * e, -ddz).normalize();
    const sy = this.heightAt(sx, sz);
    const u = snowUniform.value;
    const snow = coverAt(sx, sy, sz, this.n.y, u.x, u.y); // S-cc43c9f: bright snow washes a soft shadow out
    if (snow > 0.05) creatureShadowStats.snow++;
    this.buckets[src].push({ x: sx, y: sy, z: sz, nx: this.n.x, ny: this.n.y, nz: this.n.z, s, a: snowShadowAlpha(s.alpha, snow, src === 'boss') * rf });
    if (air > 0.3) creatureShadowStats.air++;
  }

  /** Write both buckets into the one mesh (nearest-first order is the renderers'; the cap keeps the first). */
  flush(): void {
    if (!this.mesh) return;
    let i = 0;
    creatureShadowStats.last = [];
    for (const src of ['boss', 'mob'] as const) {
      for (const b of this.buckets[src]) {
        if (i >= CSHADOW.max) break;
        this.q.setFromUnitVectors(this.up, this.n.set(b.nx, b.ny, b.nz));
        this.qy.setFromAxisAngle(this.up, b.s.yaw);
        this.q.multiply(this.qy);
        this.m.compose(this.p.set(b.x, b.y + 0.04, b.z), this.q, this.s.set(b.s.across, 1, b.s.along));
        this.mesh.setMatrixAt(i, this.m);
        this.fade.setX(i, b.a);
        if (i < 4) creatureShadowStats.last.push(Math.round(b.a * 100) / 100);
        if (i === 0) creatureShadowStats.dbg = [b.x, b.y, b.z, b.s.along, b.s.across, b.s.dx, b.s.dz].map((v) => Math.round(v * 100) / 100);
        i++;
      }
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.fade.needsUpdate = true;
    creatureShadowStats.drawn = i;
    creatureShadowStats.mob = this.buckets.mob.length;
    creatureShadowStats.boss = this.buckets.boss.length;
    const sy = this.sun.y;
    creatureShadowStats.sunK = Math.round(Math.max(0, Math.min(1, (sy - 0.04) / 0.21)) * 100) / 100;
  }
}

/** One shared layer: bosses and mobs fill it. */
export const creatureShadows = new CreatureShadows();
