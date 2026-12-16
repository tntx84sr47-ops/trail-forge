/**
 * EYESHINE (COMBAT, claude5) — eyes that catch the lantern light at night (model: shared/combat/eyeshine-model.ts).
 * One THREE.Points draw for every creature and boss: two soft glints at each view's `eyes` socket, set a little apart
 * across the head, coloured by species, as bright as eyeshine(): near, looking at you, at night. mob-render and
 * boss-render each refill their own bucket every frame (`frame` + `put`), then `flush` writes both. `?eyeshine=0` off.
 */
import * as THREE from 'three';
import { EYE, EYESHINE, darkness, eyeHalfGap, eyeshine } from '@shared/combat/eyeshine-model.ts';

/** QA (`__tfB1.eyeshine`): glints drawn last frame, the brightest, ids, darkness. */
export const eyeshineStats = { off: false, drawn: 0, max: 0, ids: [] as string[], dark: 0 };

const off = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('eyeshine') === '0';

type Src = 'mob' | 'boss';
interface Glint { id: string; x: number; y: number; z: number; r: number; g: number; b: number; a: number; s: number }

function dotTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,.9)');
  grd.addColorStop(0.45, 'rgba(255,255,255,.25)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Eyeshine {
  private points: THREE.Points | null = null;
  private readonly buckets: Record<Src, Glint[]> = { mob: [], boss: [] };
  private dark = 0;
  private storm = false;
  private readonly v = new THREE.Vector3();
  private readonly col = new THREE.Color();
  private pos = new Float32Array(EYE.max * 2 * 3);
  private colr = new Float32Array(EYE.max * 2 * 3);
  private size = new Float32Array(EYE.max * 2);

  /** Once, from a renderer's constructor. */
  attach(scene: THREE.Object3D): void {
    if (this.points || typeof document === 'undefined') return;
    eyeshineStats.off = off();
    if (eyeshineStats.off) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colr, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.PointsMaterial({ size: EYE.size, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, sizeAttenuation: true });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aSize;\n' + sh.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;');
    };
    mat.customProgramCacheKey = () => 'tf-eyeshine';
    this.points = new THREE.Points(geo, mat);
    this.points.name = 'eyeshine';
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    geo.setDrawRange(0, 0);
    this.points.visible = false; // out of the render list until a glint shows
    scene.add(this.points);
  }

  /** A renderer's frame begins: its old bucket goes; the darkness comes from the time of day. */
  frame(src: Src, timeOfDay: number, weather: string | undefined): void {
    this.buckets[src].length = 0;
    this.dark = darkness(timeOfDay);
    this.storm = weather === 'rain' || weather === 'storm';
  }

  /**
   * One body: its id, the `eyes` socket (world position read here), its heading `yaw` (atan2 x, z), the camera. Head
   * direction = the body's yaw (heads turn little in a calm walk).
   */
  put(src: Src, id: string, eyes: THREE.Object3D | undefined, feetY: number, yaw: number, cam: THREE.Vector3): void {
    if (!this.points || !eyes || this.dark <= 0 || !EYESHINE[id]) return;
    eyes.getWorldPosition(this.v);
    const dx = cam.x - this.v.x;
    const dy = cam.y - this.v.y;
    const dz = cam.z - this.v.z;
    const dist = Math.hypot(dx, dy, dz);
    const facing = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.max(1e-6, Math.hypot(dx, dz));
    const a = eyeshine(id, dist, facing, this.dark, this.storm);
    if (a <= 0.02) return;
    const e = EYESHINE[id]!;
    this.col.setHex(e.c);
    const gap = eyeHalfGap(this.v.y - feetY);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const s = 0.6 + 0.4 * e.k * Math.min(2.2, 0.6 + (this.v.y - feetY) * 0.8);
    for (const side of [-1, 1]) this.buckets[src].push({ id, x: this.v.x + rx * gap * side, y: this.v.y, z: this.v.z + rz * gap * side, r: this.col.r * a, g: this.col.g * a, b: this.col.b * a, a, s });
  }

  /** Write both buckets (called by each renderer after its loop; the second call sees both). */
  flush(): void {
    if (!this.points) return;
    let n = 0;
    let max = 0;
    for (const src of ['boss', 'mob'] as const) {
      for (const g of this.buckets[src]) {
        if (n >= EYE.max * 2) break;
        this.pos.set([g.x, g.y, g.z], n * 3);
        this.colr.set([g.r, g.g, g.b], n * 3);
        this.size[n] = g.s;
        if (g.a > max) max = g.a;
        n++;
      }
    }
    const geo = this.points.geometry;
    geo.setDrawRange(0, n);
    this.points.visible = n > 0;
    if (n === 0) {
      eyeshineStats.drawn = 0;
      eyeshineStats.max = 0;
      eyeshineStats.dark = this.dark;
      eyeshineStats.ids = [];
      return;
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
    eyeshineStats.drawn = n;
    eyeshineStats.max = Math.round(max * 100) / 100;
    eyeshineStats.dark = this.dark;
    eyeshineStats.ids = [...new Set([...this.buckets.boss, ...this.buckets.mob].map((g) => g.id))];
  }
}

export const eyeshineLayer = new Eyeshine();
