/**
 * DUNGEON-DOORS (COMBAT, claude5) — each dungeon door dressed for what waits inside (layout: shared/combat/door-art-model.ts).
 *
 * One merged vertex-colour mesh per door (1 draw call) plus a tiny unlit mesh for what glows (the Sink's light pool, the
 * Moon Glade's moonstone caps, brighter at night). Built the first time the camera comes within DOOR_ART_RANGE, hidden
 * beyond. No colliders, no shadow casting; receives shadows. Pieces sit on the terrain. Off with `?doorart=0`.
 * Same Parts merge helper as LAIR-ART.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { spaceProvider } from '@shared/combat/space-provider.ts';
import { DOOR_ART_RANGE, TORCH_H, doorArt, flicker, torchMode, type DoorArt, type DoorProp, type TorchMode } from '@shared/combat/door-art-model.ts';
import { dungeonRecords } from '@shared/combat/dungeons.ts';
import { lairNight } from '@shared/combat/lair-art-model.ts';
import { Parts } from './lair-art';

type H = (x: number, z: number) => number;

/** QA (`__tfB1.doorArt`): doors known / built / shown, pieces and triangles of the shown ones, their ids. */
export const doorArtStats = { doors: 0, built: 0, shown: 0, pieces: 0, tris: 0, ids: '', off: false, glow: 0, /** DOOR-LIFE */ torches: {} as Record<string, TorchMode>, lit: 0, flowers: 0, embers: 0 };

export const doorArtOff = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('doorart') === '0';

const C = (hex: string) => new THREE.Color(hex);
const mix = (a: string, b: string, t: number) => C(a).lerp(C(b), t);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const S = (s: number) => new THREE.Vector3(s, s, s);

/** One piece. Local heading: +z = outward from the door; right = +x after the yaw. */
function addProp(p: DoorProp, h: H, body: Parts, glow: Parts): void {
  const y = h(p.x, p.z);
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  const s = p.s;
  switch (p.k) {
    case 'plate': // a pale worn tile with a moon disc carved in (a slightly darker inlay)
      body.add(new THREE.BoxGeometry(1.3 * s, 0.12, 1.3 * s), V(p.x, y + 0.02, p.z), p.yaw, 0, S(1), mix('#b9b6a6', '#a7a596', p.tone));
      body.add(new THREE.CylinderGeometry(0.4 * s, 0.4 * s, 0.03, 12), V(p.x, y + 0.09, p.z), p.yaw, 0, S(1), C('#8e9aa3'));
      break;
    case 'moss':
      body.add(new THREE.SphereGeometry(0.7 * s, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), V(p.x, y - 0.1, p.z), p.yaw, 0, V(1.3, 0.45, 1), mix('#3f5a2c', '#56703a', p.tone));
      break;
    case 'stain': // dark wet ground
      body.add(new THREE.CircleGeometry(0.9 * s, 10).rotateX(-Math.PI / 2), V(p.x, y + 0.03, p.z), p.yaw, 0, V(1.4, 1, 1), mix('#2c3429', '#343d31', p.tone));
      break;
    case 'root': {
      // a thick root arching out of the ground: two tilted segments, thinner toward the tip, plus a knuckle
      const L = 2.4 * s;
      const r = 0.32 * Math.sqrt(s);
      const col = mix('#4a3626', '#5d4734', p.tone);
      const tilt = 0.9 + p.lean * 0.4;
      body.add(new THREE.CylinderGeometry(r * 0.75, r, L, 6), V(p.x - fx * 0.5, y + L * 0.35, p.z - fz * 0.5), p.yaw, tilt, S(1), col);
      body.add(new THREE.CylinderGeometry(r * 0.4, r * 0.75, L * 0.8, 5), V(p.x + fx * L * 0.55, y + L * 0.35, p.z + fz * L * 0.55), p.yaw, Math.PI - tilt - 0.2, S(1), col);
      body.add(new THREE.DodecahedronGeometry(r * 1.3, 0), V(p.x + fx * 0.15, y + L * 0.62, p.z + fz * 0.15), p.yaw, 0, S(1), col);
      break;
    }
    case 'post':
      body.add(new THREE.BoxGeometry(0.28 * s, 3.0, 0.28 * s), V(p.x, y + 1.4, p.z), p.yaw, 0, S(1), mix('#6b5134', '#5a4630', p.tone));
      break;
    case 'beam': {
      // across the lane on top of the two posts (posts at ±2 m, 3 m tall)
      const ang = p.yaw + Math.PI / 2;
      body.add(new THREE.BoxGeometry(0.3, 0.3, 4.6 * s), V(p.x, h(p.x, p.z) + 2.95, p.z), ang, 0, S(1), mix('#5e472f', '#6f5639', p.tone));
      break;
    }
    case 'cart': {
      const col = mix('#5e4a33', '#6e573c', p.tone);
      body.add(new THREE.BoxGeometry(0.9 * s, 0.55 * s, 1.3 * s), V(p.x, y + 0.62 * s, p.z), p.yaw, 0, S(1), col);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wx = p.x + Math.cos(p.yaw) * sx * 0.5 * s + fx * sz * 0.42 * s;
        const wz = p.z - Math.sin(p.yaw) * sx * 0.5 * s + fz * sz * 0.42 * s;
        body.add(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.08, 10), V(wx, y + 0.24 * s, wz), p.yaw, 0, S(1), C('#3d3d3b'), Math.PI / 2);
      }
      body.add(new THREE.DodecahedronGeometry(0.32 * s, 0), V(p.x, y + 0.98 * s, p.z), p.yaw, 0, V(1.2, 0.6, 1.5), C('#6a625a')); // ore heaped in it
      break;
    }
    case 'ore':
      body.add(new THREE.DodecahedronGeometry(0.32 * s, 0), V(p.x, y + 0.05, p.z), p.yaw, 0, V(1, 0.6, 1), mix('#6a625a', '#7a5a3e', p.tone));
      body.add(new THREE.DodecahedronGeometry(0.18 * s, 0), V(p.x + fx * 0.45, y + 0.02, p.z + fz * 0.45), p.yaw, 0, S(1), C('#a77b48')); // a rusty-ore glint
      break;
    case 'reed': // a bundle of tall reeds, each a thin cone leaning a little apart
      for (let i = 0; i < 7; i++) {
        const a = p.yaw + i * 0.9;
        const hh = (1.6 + ((p.tone * 13 + i * 0.41) % 1) * 0.9) * s;
        body.add(new THREE.ConeGeometry(0.05, hh, 3), V(p.x + Math.sin(a) * 0.18, y + hh / 2 - 0.05, p.z + Math.cos(a) * 0.18), a, 0.08 + (i % 3) * 0.05, S(1), mix('#8b8a4e', '#6f7a3c', ((p.tone + i * 0.17) % 1)));
      }
      break;
    case 'stilt':
      body.add(new THREE.CylinderGeometry(0.1 * s, 0.13 * s, 2.6 * s, 6), V(p.x, y + 1.1 * s, p.z), p.yaw, p.lean, S(1), mix('#7c7a72', '#8c897f', p.tone));
      break;
    case 'rib': {
      // a ship's rib: a curved timber standing up from the ground, three segments bending in over the lane side
      const col = mix('#4b3a2a', '#5b4733', p.tone);
      const side = Math.sign(p.lean) || 1;
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);
      body.add(new THREE.BoxGeometry(0.22, 1.6 * s, 0.26), V(p.x, y + 0.7 * s, p.z), p.yaw, 0, S(1), col);
      body.add(new THREE.BoxGeometry(0.2, 1.3 * s, 0.24), V(p.x + rx * side * 0.32 * s, y + 1.95 * s, p.z + rz * side * 0.32 * s), p.yaw, 0, S(1), col, -side * 0.45);
      body.add(new THREE.BoxGeometry(0.18, 1.0 * s, 0.22), V(p.x + rx * side * 0.95 * s, y + 2.8 * s, p.z + rz * side * 0.95 * s), p.yaw, 0, S(1), col, -side * 1.0);
      break;
    }
    case 'rope':
      body.add(new THREE.TorusGeometry(0.42 * s, 0.09, 5, 14).rotateX(Math.PI / 2), V(p.x, y + 0.08, p.z), p.yaw, 0, S(1), mix('#a68a5b', '#8f774f', p.tone));
      body.add(new THREE.TorusGeometry(0.3 * s, 0.08, 5, 12).rotateX(Math.PI / 2), V(p.x, y + 0.22, p.z), p.yaw, 0, S(1), C('#9a8055'));
      break;
    case 'bell':
      body.add(new THREE.BoxGeometry(0.22, 2.4, 0.22), V(p.x, y + 1.1, p.z), p.yaw, 0, S(1), C('#5a4633'));
      body.add(new THREE.BoxGeometry(0.9, 0.16, 0.16), V(p.x - Math.cos(p.yaw) * 0.35, y + 2.25, p.z + Math.sin(p.yaw) * 0.35), p.yaw, 0, S(1), C('#5a4633'));
      body.add(new THREE.CylinderGeometry(0.12 * s, 0.3 * s, 0.45 * s, 10, 1, true), V(p.x - Math.cos(p.yaw) * 0.65, y + 1.88, p.z + Math.sin(p.yaw) * 0.65), p.yaw, 0, S(1), C('#7a6a3c'));
      break;
    case 'stake': {
      const hh = 2.3 * s;
      body.add(new THREE.CylinderGeometry(0.02, 0.14, 0.45, 5), V(p.x + fx * p.lean * hh * 0.5, y + hh + 0.12, p.z + fz * p.lean * hh * 0.5), p.yaw, Math.abs(p.lean), S(1), C('#2e2722')); // a charred point
      body.add(new THREE.CylinderGeometry(0.14, 0.16, hh, 6), V(p.x + fx * p.lean * hh * 0.25, y + hh / 2 - 0.1, p.z + fz * p.lean * hh * 0.25), p.yaw, Math.abs(p.lean), S(1), mix('#4a3a2c', '#3a3029', p.tone));
      break;
    }
    case 'banner': {
      body.add(new THREE.CylinderGeometry(0.06, 0.08, 4.2 * s, 6), V(p.x, y + 2.0 * s, p.z), p.yaw, 0, S(1), C('#3b2f26'));
      // a sooty red cloth hanging from a cross-bar, frayed (a narrower lower strip)
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);
      body.add(new THREE.BoxGeometry(1.0 * s, 0.06, 0.06), V(p.x - rx * 0.5 * s, y + 4.0 * s, p.z - rz * 0.5 * s), p.yaw, 0, S(1), C('#3b2f26'));
      body.add(new THREE.BoxGeometry(0.9 * s, 1.3 * s, 0.03), V(p.x - rx * 0.5 * s, y + 3.3 * s, p.z - rz * 0.5 * s), p.yaw, 0, S(1), mix('#6a2a1e', '#552219', p.tone));
      body.add(new THREE.BoxGeometry(0.5 * s, 0.4 * s, 0.03), V(p.x - rx * 0.4 * s, y + 2.48 * s, p.z - rz * 0.4 * s), p.yaw, 0, S(1), C('#3a2420'));
      break;
    }
    case 'drip': {
      const hh = 1.9 * s;
      body.add(new THREE.ConeGeometry(0.42 * s, hh, 6), V(p.x, y + hh / 2 - 0.15, p.z), p.yaw, p.lean, S(1), mix('#2a2d33', '#383b42', p.tone));
      body.add(new THREE.DodecahedronGeometry(0.4 * s, 0), V(p.x, y + 0.05, p.z), p.yaw, 0, V(1.3, 0.5, 1.3), C('#2f3238'));
      break;
    }
    case 'pool': // a pale light pool on the ground — glows (unlit)
      glow.add(new THREE.CircleGeometry(1.1 * s, 18).rotateX(-Math.PI / 2), V(p.x, y + 0.04, p.z), p.yaw, 0, V(1.3, 1, 1), C('#9fc7d8'));
      body.add(new THREE.TorusGeometry(1.15 * s, 0.12, 4, 18).rotateX(Math.PI / 2), V(p.x, y + 0.02, p.z), p.yaw, 0, V(1.3, 1, 1), C('#2f3238'));
      break;
    case 'torch': {
      // DOOR-LIFE: a post with an iron bracket and a pitch-wrapped head; the flame is a separate mesh (lit / unlit)
      body.add(new THREE.CylinderGeometry(0.07, 0.09, TORCH_H - 0.25, 6), V(p.x, y + (TORCH_H - 0.25) / 2, p.z), p.yaw, 0, S(1), mix('#4a3828', '#5a4532', p.tone));
      body.add(new THREE.CylinderGeometry(0.13, 0.09, 0.26, 7), V(p.x, y + TORCH_H - 0.12, p.z), p.yaw, 0, S(1), C('#26201b'));
      body.add(new THREE.TorusGeometry(0.12, 0.025, 4, 10).rotateX(Math.PI / 2), V(p.x, y + TORCH_H - 0.22, p.z), p.yaw, 0, S(1), C('#3b3936'));
      break;
    }
    case 'flower': {
      const petals = ['#f2e14d', '#e86fa8', '#ffffff', '#8f7de8', '#ff9b4a'];
      for (let i = 0; i < 3; i++) {
        const ox = Math.sin(p.yaw + i * 2.1) * 0.18;
        const oz = Math.cos(p.yaw + i * 2.1) * 0.18;
        const hh = (0.28 + i * 0.07) * p.s;
        body.add(new THREE.CylinderGeometry(0.012, 0.018, hh, 3), V(p.x + ox, y + hh / 2, p.z + oz), 0, 0.1, S(1), C('#4f7a35'));
        body.add(new THREE.OctahedronGeometry(0.07 * p.s, 0), V(p.x + ox, y + hh + 0.03, p.z + oz), p.yaw, 0, V(1, 0.55, 1), C(petals[Math.floor((p.tone * 5 + i) % 5)]!));
      }
      break;
    }
    case 'moonstone': {
      const hh = 1.5 * s;
      body.add(new THREE.CylinderGeometry(0.3 * s, 0.5 * s, hh, 6), V(p.x, y + hh / 2 - 0.15, p.z), p.yaw, p.lean * 0.3, V(1, 1, 0.7), mix('#c9ccd2', '#b6bac2', p.tone));
      glow.add(new THREE.SphereGeometry(0.2 * s, 8, 6), V(p.x, y + hh - 0.05, p.z), p.yaw, 0, V(1.3, 0.55, 1), C('#d8e8ff'));
      break;
    }
  }
}

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false });

interface View {
  art: DoorArt;
  group: THREE.Group | null;
  glow: THREE.Mesh | null;
  tris: number;
  /** DOOR-LIFE: one flame per torch (scaled each frame), and the wildflowers */
  flames: THREE.Mesh[];
  flowers: THREE.Mesh | null;
}

/** DOOR-LIFE: a flame = an outer orange cone + an inner yellow core, unlit and additive, its base at the origin. */
function flameGeo(): THREE.BufferGeometry {
  const p = new Parts();
  p.add(new THREE.ConeGeometry(0.15, 0.5, 7), V(0, 0.25, 0), 0, 0, S(1), C('#ff8a2a'));
  p.add(new THREE.ConeGeometry(0.08, 0.32, 6), V(0, 0.17, 0), 0, 0, S(1), C('#ffe07a'));
  return p.merge()!;
}
let flameG: THREE.BufferGeometry | null = null;
const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending });

export class DoorArtLayer {
  private readonly root = new THREE.Group();
  private views: View[] = [];
  private key = '';
  private readonly off = doorArtOff();
  private readonly heightAt: H;
  private lastT = 0;
  private fx: ((kind: 'spark' | 'smoke', x: number, y: number, z: number, n: number, scale: number) => void) | null = null;

  /** DOOR-LIFE: embers and smoke through the shared particle pool (boss-render's dust hook). */
  bindFx(fn: (kind: 'spark' | 'smoke', x: number, y: number, z: number, n: number, scale: number) => void): void {
    this.fx = fn;
  }

  constructor(scene: THREE.Object3D, heightAt: H) {
    this.heightAt = heightAt;
    this.root.name = 'door-art';
    scene.add(this.root);
    doorArtStats.off = this.off;
  }

  private build(v: View): void {
    const body = new Parts();
    const glow = new Parts();
    for (const p of v.art.props) addProp(p, this.heightAt, body, glow);
    const g = new THREE.Group();
    g.name = `door-art:${v.art.id}`;
    const bg = body.merge();
    if (bg) {
      const m = new THREE.Mesh(bg, bodyMat);
      m.receiveShadow = true;
      m.raycast = () => undefined;
      g.add(m);
      v.tris += bg.getAttribute('position').count / 3;
    }
    const gg = glow.merge();
    if (gg) {
      v.glow = new THREE.Mesh(gg, glowMat.clone());
      v.glow.raycast = () => undefined;
      g.add(v.glow);
    }
    flameG ??= flameGeo();
    for (const t of v.art.torches) {
      const f = new THREE.Mesh(flameG, flameMat);
      f.position.set(t.x, this.heightAt(t.x, t.z) + TORCH_H, t.z);
      f.raycast = () => undefined;
      f.visible = false;
      v.flames.push(f);
      g.add(f);
    }
    const fl = new Parts();
    for (const p of v.art.flowers) addProp(p, this.heightAt, fl, fl);
    const fg = fl.merge();
    if (fg) {
      v.flowers = new THREE.Mesh(fg, bodyMat);
      v.flowers.raycast = () => undefined;
      v.flowers.visible = false;
      g.add(v.flowers);
    }
    v.group = g;
    this.root.add(g);
    doorArtStats.built++;
  }

  update(state: GameState, cam: THREE.Camera): void {
    if (this.off) return;
    const key = `${state.seed}|${state.mapId}|${state.worldV ?? 1}`;
    if (key !== this.key) {
      for (const v of this.views) if (v.group) this.root.remove(v.group);
      this.views = spaceProvider().dungeons(state).map((d) => ({ art: doorArt(d), group: null, glow: null, tris: 0, flames: [], flowers: null }));
      this.key = key;
      doorArtStats.doors = this.views.length;
    }
    const night = lairNight(state.timeOfDay);
    const recs = dungeonRecords(state);
    const t = performance.now() / 1000;
    const dtE = Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;
    const torches: Record<string, TorchMode> = {};
    let lit = 0;
    let flowersN = 0;
    let shown = 0;
    let pieces = 0;
    let tris = 0;
    let glowN = 0;
    const ids: string[] = [];
    for (const v of this.views) {
      const near = Math.hypot(cam.position.x - v.art.x, cam.position.z - v.art.z) < DOOR_ART_RANGE;
      if (near && !v.group) this.build(v);
      if (!v.group) continue;
      v.group.visible = near;
      if (!near) continue;
      shown++;
      pieces += v.art.props.length;
      tris += v.tris;
      ids.push(v.art.id);
      if (v.glow) {
        (v.glow.material as THREE.MeshBasicMaterial).opacity = night ? 0.95 : 0.55;
        glowN++;
      }
      // DOOR-LIFE: torches while a run is on (or a cleared door at night), flowers at a cleared door
      const rec = recs[v.art.id];
      const mode = torchMode(rec, night);
      torches[v.art.id] = mode;
      v.flames.forEach((f, i) => {
        f.visible = mode !== 'off';
        if (!f.visible) return;
        lit++;
        const k = flicker(t, i + v.art.x * 0.01) * (mode === 'run' ? 1 : 0.8);
        f.scale.set(0.9 + (k - 1) * 0.4, k, 0.9 + (k - 1) * 0.4);
        f.rotation.y = t * 0.7 + i;
        if (this.fx && Math.random() < dtE * (mode === 'run' ? 2.2 : 1.2)) {
          this.fx('spark', f.position.x, f.position.y + 0.35, f.position.z, 1, 0.5);
          doorArtStats.embers++;
        }
        if (this.fx && Math.random() < dtE * 0.9) this.fx('smoke', f.position.x, f.position.y + 0.6, f.position.z, 1, 0.45);
      });
      if (v.flowers) {
        v.flowers.visible = (rec?.wins ?? 0) > 0;
        if (v.flowers.visible) flowersN++;
      }
    }
    doorArtStats.shown = shown;
    doorArtStats.pieces = pieces;
    doorArtStats.tris = Math.round(tris);
    doorArtStats.ids = ids.join(',');
    doorArtStats.glow = glowN;
    doorArtStats.torches = torches;
    doorArtStats.lit = lit;
    doorArtStats.flowers = flowersN;
  }
}
