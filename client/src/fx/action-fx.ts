import * as THREE from 'three';
import type { GameEvent } from '@shared/index.ts';
import { ITEMS } from '../data/items';
import type { Sfx, SfxMaterial } from '../audio/sfx';
import type { CameraRig } from '../camera/rig';

const POOL = 192;
const GRAVITY = 9.5;

const PALETTE: Record<string, { colors: string[]; material: SfxMaterial; size: number }> = {
  tree: { colors: ['#c79a5e', '#8d6236', '#e0b985', '#6b4a26'], material: 'wood', size: 0.22 },
  stone: { colors: ['#a5a5a2', '#cbc9c1', '#74736f', '#8d8c88'], material: 'stone', size: 0.19 },
  fiber: { colors: ['#86b83c', '#aed45f', '#52902f', '#c4dc7a'], material: 'grass', size: 0.17 },
  scrap: { colors: ['#b8b8c4', '#8f8f9c', '#d8d8e2'], material: 'metal', size: 0.15 },
  /** crafting strokes: wood chips + a few warm sparks */
  craft: { colors: ['#e0b985', '#c79a5e', '#ffd27a', '#fff1b8'], material: 'wood', size: 0.1 },
  /** campfire / furnace work: embers */
  ember: { colors: ['#ffb347', '#ff7a2f', '#ffd27a', '#ff5a1f'], material: 'metal', size: 0.09 },
  /** item finished: golden sparkle */
  done: { colors: ['#ffe38a', '#fff6cf', '#ffd04a', '#bff59a'], material: 'wood', size: 0.13 },
};

/** Action juice: one-draw-call particle pool, material sounds, flying resource icon, "+N" text, tree-fall shake. */
export class ActionFx {
  private readonly points: THREE.Points;
  private readonly pos = new Float32Array(POOL * 3);
  private readonly col = new Float32Array(POOL * 3);
  private readonly vel = new Float32Array(POOL * 3);
  private readonly life = new Float32Array(POOL);
  private next = 0;
  private readonly layer: HTMLElement;
  private readonly tmp = new THREE.Vector3();
  readonly stats = { particles: 0, floaters: 0, flies: 0, shakes: 0 };

  private readonly camRig: CameraRig;
  private readonly sfx: Sfx;

  constructor(scene: THREE.Scene, camRig: CameraRig, sfx: Sfx) {
    this.camRig = camRig;
    this.sfx = sfx;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    for (let i = 0; i < POOL; i++) this.pos[i * 3 + 1] = -9999;
    const m = new THREE.PointsMaterial({ size: 0.12, vertexColors: true, sizeAttenuation: true, depthWrite: false });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.layer = document.createElement('div');
    this.layer.className = 'fx-layer';
    document.body.appendChild(this.layer);
    this.installSquish();
  }

  private installSquish(): void {
    const sel = 'button, [role="button"], .btn';
    const clear = () => document.querySelectorAll('.squish').forEach((el) => el.classList.remove('squish'));
    document.addEventListener(
      'pointerdown',
      (e) => {
        const el = (e.target as Element | null)?.closest?.(sel);
        if (el) el.classList.add('squish');
      },
      { passive: true, capture: true },
    );
    document.addEventListener('pointerup', clear, { passive: true, capture: true });
    document.addEventListener('pointercancel', clear, { passive: true, capture: true });
    document.addEventListener('touchend', clear, { passive: true, capture: true });
    window.addEventListener('blur', clear);
  }

  private burst(x: number, y: number, z: number, kind: string, count: number): void {
    const pal = PALETTE[kind] ?? PALETTE.tree!;
    (this.points.material as THREE.PointsMaterial).size = pal.size;
    const c = new THREE.Color();
    for (let n = 0; n < count; n++) {
      const i = this.next++ % POOL;
      this.pos[i * 3] = x + (Math.random() - 0.5) * 0.25;
      this.pos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.25;
      this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.25;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.2 + Math.random() * 2.6;
      this.vel[i * 3] = Math.cos(a) * sp;
      this.vel[i * 3 + 1] = 1.8 + Math.random() * 2.6;
      this.vel[i * 3 + 2] = Math.sin(a) * sp;
      this.life[i] = 0.45 + Math.random() * 0.5;
      c.set(pal.colors[Math.floor(Math.random() * pal.colors.length)]!);
      this.col[i * 3] = c.r;
      this.col[i * 3 + 1] = c.g;
      this.col[i * 3 + 2] = c.b;
    }
    this.stats.particles += count;
  }

  private toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const cam = this.camRig.camera;
    this.tmp.set(x, y, z).project(cam);
    if (this.tmp.z > 1 || Math.abs(this.tmp.x) > 1.4 || Math.abs(this.tmp.y) > 1.4) return { x: innerWidth / 2, y: innerHeight * 0.45 };
    return { x: (this.tmp.x * 0.5 + 0.5) * innerWidth, y: (-this.tmp.y * 0.5 + 0.5) * innerHeight };
  }

  private floater(text: string, at: { x: number; y: number }): void {
    if (this.layer.querySelectorAll('.fx-float').length > 5) this.layer.querySelector('.fx-float')?.remove();
    const el = document.createElement('div');
    el.className = 'fx-float';
    el.textContent = text;
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y}px`;
    this.layer.appendChild(el);
    this.stats.floaters++;
    const anim = el.animate(
      [
        { transform: 'translate(-50%, 0) scale(.7)', opacity: 0 },
        { transform: 'translate(-50%, -18px) scale(1.15)', opacity: 1, offset: 0.2 },
        { transform: 'translate(-50%, -62px) scale(1)', opacity: 0 },
      ],
      { duration: 950, easing: 'ease-out' },
    );
    anim.onfinish = () => el.remove();
  }

  private fly(icon: string, from: { x: number; y: number }): void {
    const bag = document.querySelector('[data-act="bag"]') as HTMLElement | null;
    if (!bag) return;
    if (this.layer.querySelectorAll('.fx-fly').length > 4) this.layer.querySelector('.fx-fly')?.remove();
    const r = bag.getBoundingClientRect();
    const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const el = document.createElement('div');
    el.className = 'fx-fly';
    el.textContent = icon;
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    this.layer.appendChild(el);
    this.stats.flies++;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const anim = el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(.8)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.35}px), calc(-50% + ${dy * 0.35 - 46}px)) scale(1.2)`, opacity: 1, offset: 0.4 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.45)`, opacity: 0.85 },
      ],
      { duration: 720, easing: 'cubic-bezier(.4,0,.8,.6)' },
    );
    anim.onfinish = () => {
      el.remove();
      bag.classList.remove('bump');
      void bag.offsetWidth;
      bag.classList.add('bump');
      this.sfx.pickup();
    };
  }

  handle(ev: GameEvent): void {
    if (ev.type === 'gatherHit') {
      const pal = PALETTE[ev.kind] ?? PALETTE.tree!;
      this.sfx.hit(pal.material);
      this.burst(ev.x, ev.y, ev.z, ev.kind, ev.felled ? 42 : 16);
      const icon = ITEMS[ev.item as keyof typeof ITEMS]?.icon ?? '✦';
      const at = this.toScreen(ev.x, ev.y + 0.6, ev.z);
      this.floater(`+${ev.qty} ${icon}`, at);
      this.fly(icon, at);
      if (ev.felled && ev.kind === 'tree') {
        this.sfx.treeFall();
        this.camRig.shake(0.09, 0.7);
        this.stats.shakes++;
      }
    } else if (ev.type === 'craftHit') {
      const hot = ev.station === 'campfire' || ev.station === 'furnace';
      this.burst(ev.x, ev.y, ev.z, hot ? 'ember' : 'craft', 7);
      this.sfx.hit(hot ? 'metal' : 'wood');
    } else if (ev.type === 'craft') {
      this.sfx.craft();
      if (ev.x !== undefined && ev.y !== undefined && ev.z !== undefined) {
        this.burst(ev.x, ev.y + 0.4, ev.z, 'done', 26);
        const icon = ev.icon ?? ITEMS[ev.item as keyof typeof ITEMS]?.icon ?? '✨';
        const at = this.toScreen(ev.x, ev.y + 0.9, ev.z);
        this.floater(`+${ev.qty ?? 1} ${icon}`, at);
        // items fly into the bag; placed objects (campfire, tent…) stay in the world
        if (ITEMS[ev.item as keyof typeof ITEMS]) this.fly(icon, at);
      }
    } else if (ev.type === 'build') {
      this.sfx.build();
    } else if (ev.type === 'fx' && ev.name === 'collapse') {
      this.sfx.hit('wood');
      this.burst(ev.x, ev.y, ev.z, 'stone', 30);
      this.burst(ev.x, ev.y, ev.z, 'tree', 20);
      this.camRig.shake(0.06, 0.5);
      this.stats.shakes++;
    }
  }

  update(dt: number): void {
    let alive = false;
    for (let i = 0; i < POOL; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      if (this.life[i]! <= 0) {
        this.pos[i * 3 + 1] = -9999;
        continue;
      }
      alive = true;
      this.vel[i * 3 + 1]! -= GRAVITY * dt;
      this.pos[i * 3]! += this.vel[i * 3]! * dt;
      this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt;
      this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt;
    }
    this.points.visible = alive;
    if (alive) (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if (alive) (this.points.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}
