/**
 * EYESHINE (COMBAT, claude5) — eyes that catch the lantern light at night (model: shared/combat/eyeshine-model.ts).
 * One THREE.Points draw for every creature and boss: two soft glints at each view's `eyes` socket, set a little apart
 * across the head, coloured by species, as bright as eyeshine(): near, looking at you, at night. mob-render and
 * boss-render each refill their own bucket every frame (`frame` + `put`), then `flush` writes both. `?eyeshine=0` off.
 */
import * as THREE from 'three';
import { EYE, EYESHINE, SPIDER, blinkOpen, darkness, eyeHalfGap, eyeshine, seedOf, spiderSparkles, type Sparkle, type Watcher } from '@shared/combat/eyeshine-model.ts';
import { kickFx } from './kick-fx';
import { snowUniform } from '../render/snowline.ts';

/** QA (`__tfB1.eyeshine`): eye glints drawn last frame, the brightest, ids, darkness; grass spider sparkles; watchers. */
export const eyeshineStats = { off: false, drawn: 0, max: 0, ids: [] as string[], dark: 0, spiders: 0, watchers: 0, mini: 0, at: [] as number[][] };

const now = (): number => performance.now() / 1000;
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
  private readonly seen: Record<Src, Watcher[]> = { mob: [], boss: [] };
  private dark = 0;
  private storm = false;
  private heightAt: ((x: number, z: number) => number) | null = null;
  private hero: { x: number; z: number } | null = null;
  private readonly camAt = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private readonly sparks: Sparkle[] = [];
  private readonly v = new THREE.Vector3();
  private readonly col = new THREE.Color();
  private readonly spiderCol = new THREE.Color(SPIDER.c);
  private static readonly N = EYE.max * 2 + SPIDER.max + 72; // + NIGHT-LIFE extras (moths, frog eyes)
  private readonly extras: number[] = []; // NIGHT-LIFE: x, y, z, r, g, b, size per point
  private quiet: ((x: number, z: number) => boolean) | null = null;
  private pos = new Float32Array(Eyeshine.N * 3);
  private colr = new Float32Array(Eyeshine.N * 3);
  private size = new Float32Array(Eyeshine.N);

  /** Once, from a renderer's constructor (`heightAt` sets the grass sparkles on the ground). */
  attach(scene: THREE.Object3D, heightAt?: (x: number, z: number) => number): void {
    if (heightAt && !this.heightAt) this.heightAt = heightAt;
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

  /**
   * A renderer's frame begins: its old bucket goes; the darkness comes from the time of day. The mob renderer also
   * gives the camera and the hero (NIGHT-EYES: the wolf-spider sparkles in the grass around the hero's lantern).
   */
  frame(src: Src, timeOfDay: number, weather: string | undefined, cam?: THREE.Camera, hero?: { x: number; z: number }): void {
    this.buckets[src].length = 0;
    this.seen[src].length = 0;
    this.dark = darkness(timeOfDay);
    this.storm = weather === 'rain' || weather === 'storm';
    if (cam && hero) {
      cam.getWorldPosition(this.camAt);
      cam.getWorldDirection(this.camDir);
      this.hero = hero;
    }
  }

  /**
   * One body: its id and uid (own blink rhythm), the `eyes` socket (world position read here), its heading `yaw`
   * (atan2 x, z), the camera. Head direction = the body's yaw (heads turn little in a calm walk).
   */
  put(src: Src, id: string, uid: string, eyes: THREE.Object3D | undefined, feetY: number, yaw: number, cam: THREE.Vector3): void {
    if (!this.points || !eyes || this.dark <= 0 || !EYESHINE[id]) return;
    eyes.getWorldPosition(this.v);
    const dx = cam.x - this.v.x;
    const dy = cam.y - this.v.y;
    const dz = cam.z - this.v.z;
    const dist = Math.hypot(dx, dy, dz);
    const facing = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.max(1e-6, Math.hypot(dx, dz));
    const shine = eyeshine(id, dist, facing, this.dark, this.storm);
    if (shine <= 0.02) return;
    const e = EYESHINE[id]!;
    this.seen[src].push({ x: this.v.x, z: this.v.z, yaw, c: e.c, a: shine });
    const open = blinkOpen(seedOf(uid), now());
    if (open < 0.1) return; // lids down
    const a = shine * open;
    this.col.setHex(e.c);
    const gap = eyeHalfGap(this.v.y - feetY);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const s = 0.6 + 0.4 * e.k * Math.min(2.2, 0.6 + (this.v.y - feetY) * 0.8);
    for (const side of [-1, 1]) this.buckets[src].push({ id, x: this.v.x + rx * gap * side, y: this.v.y, z: this.v.z + rz * gap * side, r: this.col.r * a, g: this.col.g * a, b: this.col.b * a, a, s });
  }

  /** NIGHT-LIFE: drop last frame's extra points and set where spiders keep away (camp, villages). */
  clearExtra(quiet: ((x: number, z: number) => boolean) | null): void {
    this.extras.length = 0;
    this.quiet = quiet;
  }

  /** NIGHT-LIFE: one more additive point this frame (a moth, a frog's eye); colour already scaled by brightness. */
  extra(x: number, y: number, z: number, r: number, g: number, b: number, size: number): void {
    if (this.extras.length < 72 * 7) this.extras.push(x, y, z, r, g, b, size);
  }

  /** Creatures whose eyes shine this frame (the minimap's watching dots), blinks ignored. */
  watchers(): readonly Watcher[] {
    return this.seen.boss.length ? [...this.seen.boss, ...this.seen.mob] : this.seen.mob;
  }

  /** Write both buckets and the grass sparkles (called by each renderer after its loop; the second call sees both). */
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
    const eyes = n;
    let spiders = 0;
    eyeshineStats.at.length = 0;
    if (this.hero && this.heightAt && this.dark > 0.05) {
      const fl = Math.hypot(this.camDir.x, this.camDir.z) || 1;
      spiderSparkles(this.hero.x, this.hero.z, this.camAt.x, this.camAt.z, this.camDir.x / fl, this.camDir.z / fl, this.dark, this.storm, now(), this.sparks);
      const wl = kickFx.water();
      const snow = snowUniform.value.x;
      for (const p of this.sparks) {
        const gy = this.heightAt(p.x, p.z);
        if (gy < wl + 0.05 || gy > snow) continue; // no spiders on water or snow
        if (this.quiet?.(p.x, p.z)) continue; // NIGHT-LIFE: none in camp / village light
        this.pos.set([p.x, gy + 0.35, p.z], n * 3); // up the grass stems (the game's grass would hide them at the soil)
        const c = this.spiderCol;
        const k = Math.min(1.8, p.a * 1.8); // a mirror-bright pin-point: over-driven, the additive blend clips it white-teal
        this.colr.set([c.r * k, c.g * k, c.b * k], n * 3);
        this.size[n] = SPIDER.size;
        if (spiders < 4) eyeshineStats.at.push([Math.round(p.x * 10) / 10, Math.round((gy + 0.35) * 10) / 10, Math.round(p.z * 10) / 10, Math.round(p.a * 100) / 100]);
        n++;
        spiders++;
      }
    }
    const E = this.extras;
    for (let i = 0; i + 6 < E.length && n < Eyeshine.N; i += 7) {
      this.pos.set([E[i], E[i + 1], E[i + 2]], n * 3);
      this.colr.set([E[i + 3], E[i + 4], E[i + 5]], n * 3);
      this.size[n] = E[i + 6];
      n++;
    }
    const geo = this.points.geometry;
    geo.setDrawRange(0, n);
    this.points.visible = n > 0;
    eyeshineStats.drawn = eyes;
    eyeshineStats.spiders = spiders;
    eyeshineStats.watchers = this.seen.boss.length + this.seen.mob.length;
    eyeshineStats.dark = this.dark;
    if (n === 0) {
      eyeshineStats.max = 0;
      eyeshineStats.ids = [];
      return;
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
    eyeshineStats.max = Math.round(max * 100) / 100;
    eyeshineStats.ids = [...new Set([...this.buckets.boss, ...this.buckets.mob].map((g) => g.id))];
  }
}

export const eyeshineLayer = new Eyeshine();
