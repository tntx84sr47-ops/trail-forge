/**
 * LAIR-ART (COMBAT) — the landmark at each open-world boss lair (layout: shared/combat/lair-art-model.ts).
 *
 * One merged vertex-colour mesh per lair (1 draw call), built the first time the camera comes within LAIR_ART_RANGE
 * and hidden beyond it; the Lost Lights Turtle's lantern glass is a second tiny unlit mesh (it glows at night), and the
 * wildflowers around the heart a third, shown only once that boss has been finished. No colliders (decor on the rim:
 * the family walks through like through tall grass), no shadow casting (COMBAT's draw budget), receives shadows.
 * Every piece sits on the terrain: logs follow the slope between their two ends, stones and stumps sink a little.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/types.ts';
import { allLairs, lairMarks } from '@shared/combat/lair-marks.ts';
import { BURST_N, BURST_SEC, IDLE_N, LAIR_ART_RANGE, LAIR_FAR_RANGE, LAIR_FX, lairArt, lairBurstAt, lairFxAt, lairIdleAt, lairNight, mistOpacity, type LairArt, type LairProp } from '@shared/combat/lair-art-model.ts';
import { gentle } from '@shared/combat/rules.ts';

type H = (x: number, z: number) => number;

/** QA (`__tfB1.lairArt`): lairs built / shown now, pieces and triangles of the shown ones, flowers shown. */
export const lairArtStats = { built: 0, shown: 0, pieces: 0, tris: 0, flowers: 0, ids: '', awake: '', fx: 0, far: '', farTris: 0, bursts: 0, burstNow: '', mist: 0, wind: 0, wet: false, grow: 1, idle: '' };

const C = (hex: string) => new THREE.Color(hex);
const mix = (a: string, b: string, t: number) => C(a).lerp(C(b), t);

export class Parts {
  readonly list: THREE.BufferGeometry[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  /** Add `g` (local, +y up) at `pos`, turned to `yaw`, tilted `pitch` toward its heading, scaled `sc`, in `col`. */
  add(g: THREE.BufferGeometry, pos: THREE.Vector3, yaw: number, pitch: number, sc: THREE.Vector3, col: THREE.Color, roll = 0): void {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute('uv');
    this.e.set(pitch, yaw, roll);
    this.q.setFromEuler(this.e);
    this.m.compose(pos, this.q, sc);
    geo.applyMatrix4(this.m);
    const n = geo.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // a little per-vertex grain so big surfaces are not flat colour
      const k = 0.9 + 0.2 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1);
      c[i * 3] = col.r * k;
      c[i * 3 + 1] = col.g * k;
      c[i * 3 + 2] = col.b * k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.list.push(geo);
  }
  merge(): THREE.BufferGeometry | null {
    if (!this.list.length) return null;
    const g = mergeGeometries(this.list, false);
    for (const p of this.list) p.dispose();
    return g;
  }
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const S = (s: number) => new THREE.Vector3(s, s, s);

function addProp(p: LairProp, h: H, body: Parts, glow: Parts): void {
  const y = h(p.x, p.z);
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  switch (p.k) {
    case 'log': {
      const L = 6.4 * p.s;
      const r = 0.42 * Math.sqrt(p.s);
      const y1 = h(p.x - (fx * L) / 2, p.z - (fz * L) / 2);
      const y2 = h(p.x + (fx * L) / 2, p.z + (fz * L) / 2);
      const pitch = Math.PI / 2 - Math.atan2(y2 - y1, L); // the cylinder's +y laid along the heading, following the slope
      body.add(new THREE.CylinderGeometry(r * 0.85, r, L, 8), V(p.x, (y1 + y2) / 2 + r * 0.7, p.z), p.yaw, pitch, S(1), mix('#4f3c2a', '#6b5640', p.tone));
      // the torn root plate at the thick end, and one broken branch
      body.add(new THREE.DodecahedronGeometry(r * 2.1, 0), V(p.x - fx * (L / 2 + r * 0.6), y1 + r * 1.3, p.z - fz * (L / 2 + r * 0.6)), p.yaw, 0.3, V(1, 1, 0.45), mix('#5a4632', '#4a3b2c', p.tone));
      body.add(new THREE.CylinderGeometry(0.05, 0.11, 1.4 * p.s, 5), V(p.x + fx * L * 0.15, (y1 + y2) / 2 + r * 1.6, p.z + fz * L * 0.15), p.yaw + 1.2, 0.7, S(1), C('#5d4a36'));
      break;
    }
    case 'stump': {
      const hh = 1.4 * p.s;
      const r = 0.55 * p.s;
      body.add(new THREE.CylinderGeometry(r * 0.9, r * 1.15, hh, 8), V(p.x, y + hh / 2 - 0.1, p.z), p.yaw, 0, S(1), mix('#55412e', '#6a5540', p.tone));
      // snapped top: a ragged crown of pale splinters (inner wood), different heights
      for (let i = 0; i < 4; i++) {
        const a = p.yaw + i * 1.7;
        const sh = hh * (0.25 + ((p.tone * 7 + i * 0.37) % 1) * 0.45);
        body.add(new THREE.ConeGeometry(r * 0.3, sh, 4), V(p.x + Math.sin(a) * r * 0.5, y + hh - 0.1 + sh / 2, p.z + Math.cos(a) * r * 0.5), a, 0.12, S(1), mix('#c4a97f', '#a38a64', (p.tone + i * 0.3) % 1));
      }
      break;
    }
    case 'stone': {
      const hh = 4.4 * p.s;
      body.add(new THREE.CylinderGeometry(0.55 * p.s, 1.0 * p.s, hh, 5), V(p.x, y + hh / 2 - 0.35, p.z), p.yaw, p.lean, V(1, 1, 0.62), mix('#41464c', '#5a5f66', p.tone));
      body.add(new THREE.CylinderGeometry(1.05 * p.s, 1.15 * p.s, 0.5, 6), V(p.x, y + 0.05, p.z), p.yaw, 0, V(1, 1, 0.7), mix('#3f5a2c', '#56703a', p.tone)); // moss at the foot
      body.add(new THREE.DodecahedronGeometry(0.5 * p.s, 0), V(p.x + fx * 0.6, y + 0.15, p.z + fz * 0.6), p.yaw, 0, V(1, 0.5, 1), C('#4a4d50'));
      break;
    }
    case 'deadtree': {
      const hh = 8.5 * p.s;
      const lean = p.lean;
      const base = V(p.x, y - 0.2, p.z);
      body.add(new THREE.CylinderGeometry(0.13 * p.s, 0.4 * p.s, hh, 6), base.clone().add(V(fx * Math.sin(lean) * hh / 2, Math.cos(lean) * hh / 2, fz * Math.sin(lean) * hh / 2)), p.yaw, lean, S(1), mix('#7d766c', '#948c80', p.tone));
      // 3 bare branches, swept downwind
      for (let i = 0; i < 3; i++) {
        const t = 0.45 + i * 0.17;
        const at = base.clone().add(V(fx * Math.sin(lean) * hh * t, Math.cos(lean) * hh * t, fz * Math.sin(lean) * hh * t));
        const side = i % 2 ? 1 : -1;
        body.add(new THREE.CylinderGeometry(0.04 * p.s, 0.1 * p.s, 2.6 * p.s, 5), at.add(V(0, 0.6 * p.s, 0)), p.yaw + side * 0.5, lean + 0.6, S(1), C('#857d72'));
      }
      break;
    }
    case 'rock':
      body.add(new THREE.DodecahedronGeometry(1.15 * p.s, 0), V(p.x, y + 0.25 * p.s, p.z), p.yaw, 0.2, V(1, 0.62, 1.15), mix('#6f6b64', '#8a857b', p.tone));
      break;
    case 'cairn': {
      let yy = y - 0.1;
      for (let i = 0; i < 6; i++) {
        const r = (1.5 - i * 0.21) * p.s;
        body.add(new THREE.DodecahedronGeometry(r, 0), V(p.x + Math.sin(i * 2.1) * 0.12, yy + r * 0.55, p.z + Math.cos(i * 2.1) * 0.12), i * 0.9, 0.1, V(1, 0.62, 1), mix('#9aa3a8', '#c8d0d5', (p.tone + i * 0.2) % 1));
        yy += r * 1.05;
      }
      break;
    }
    case 'antler': {
      // a shed antler lying on its side: curved beam (3 segments) + 4 tines pointing up
      const col = mix('#e8dfca', '#d6c9ab', p.tone);
      let px = p.x;
      let pz = p.z;
      for (let i = 0; i < 3; i++) {
        const a = p.yaw + i * 0.35;
        const len = 1.1 * p.s;
        body.add(new THREE.CylinderGeometry(0.05, 0.08, len, 5), V(px + Math.sin(a) * len / 2, y + 0.12, pz + Math.cos(a) * len / 2), a, Math.PI / 2 - 0.08, S(1), col);
        px += Math.sin(a) * len;
        pz += Math.cos(a) * len;
        body.add(new THREE.ConeGeometry(0.05, 0.55 * p.s, 5), V(px, y + 0.4 * p.s, pz), a, 0.35, S(1), col);
      }
      break;
    }
    case 'shell': {
      const col = mix('#55603a', '#6e6040', p.tone);
      body.add(new THREE.SphereGeometry(3.6 * p.s, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), V(p.x, y - 0.3, p.z), p.yaw, 0.05, V(1, 0.62, 1.25), col);
      // the darker rim of the shell, low on the ground, and four stone legs
      body.add(new THREE.CylinderGeometry(3.75 * p.s, 3.9 * p.s, 0.55, 9), V(p.x, y + 0.05, p.z), p.yaw, 0.05, V(1, 1, 1.25), C('#3e3a28'));
      for (const [lx, lz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) body.add(new THREE.DodecahedronGeometry(0.75 * p.s, 0), V(p.x + (fx * lz * 2.6 + fz * lx * 2.9) * p.s, y + 0.25, p.z + (fz * lz * 2.6 - fx * lx * 2.9) * p.s), p.yaw, 0, V(1, 0.55, 1.2), C('#5f6640'));
      // the plates: a raised ridge row of flat stones along the back
      for (let i = -2; i <= 2; i++) body.add(new THREE.DodecahedronGeometry(0.75 * p.s, 0), V(p.x + fx * i * 1.25 * p.s, y + 1.9 * p.s - Math.abs(i) * 0.3, p.z + fz * i * 1.25 * p.s), p.yaw + i, 0, V(1, 0.4, 1), C('#9a8d5e'));
      // the stone head, low in front
      body.add(new THREE.DodecahedronGeometry(1.1 * p.s, 0), V(p.x + fx * 4.6 * p.s, y + 0.4, p.z + fz * 4.6 * p.s), p.yaw, 0, V(0.85, 0.7, 1.2), C('#5f6640'));
      break;
    }
    case 'lantern': {
      body.add(new THREE.CylinderGeometry(0.07, 0.1, 1.7, 5), V(p.x, y + 0.8, p.z), p.yaw, 0, S(1), C('#4a3a2a'));
      body.add(new THREE.ConeGeometry(0.26, 0.22, 4), V(p.x, y + 1.98, p.z), p.yaw + Math.PI / 4, 0, S(1), C('#3b2e22'));
      glow.add(new THREE.BoxGeometry(0.26, 0.3, 0.26), V(p.x, y + 1.72, p.z), p.yaw, 0, S(1), C('#ffd27a'));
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
  }
}

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** LAIR-ART-4: the peace flowers grow out of the ground during the finish burst (uAge = burst age, s; ≥ 4 = grown). */
const flowerUniforms = new Map<string, { value: number }>();
function flowerMat(id: string): THREE.MeshStandardMaterial {
  const m = bodyMat.clone();
  const u = { value: 99 };
  flowerUniforms.set(id, u);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAge = u;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aBase;\nattribute float aDelay;\nuniform float uAge;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float gu = clamp(uAge / ${BURST_SEC.toFixed(1)}, 0.0, 1.0);
        float gk = clamp((gu * 1.6 - aDelay * 0.6) / 0.7, 0.0, 1.0);
        gk = gk * gk * (3.0 - 2.0 * gk);
        transformed = aBase + (transformed - aBase) * gk;`,
      );
  };
  m.customProgramCacheKey = () => 'lair-flower-grow';
  return m;
}

/** LAIR-ART-2: one soft round dot for every lair particle (made once). */
let dot: THREE.Texture | null = null;
function dotTex(): THREE.Texture {
  if (dot) return dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  dot = new THREE.CanvasTexture(c);
  return dot;
}

/** LAIR-ART-2 far LOD: one low silhouette per lair kind (local, +y up). */
function farShape(a: LairArt, h: H, out: Parts): void {
  const x = a.heart.x;
  const z = a.heart.z;
  const y = h(x, z);
  const col = C('#3c3a36');
  switch (a.id) {
    case 'boss_murk_guardian':
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const px = a.centre.x + Math.sin(ang) * a.radius * 0.95;
        const pz = a.centre.z + Math.cos(ang) * a.radius * 0.95;
        out.add(new THREE.BoxGeometry(1.6, 4.4, 1), V(px, h(px, pz) + 2, pz), ang, 0.1, S(1), col);
      }
      break;
    case 'boss_squall':
      out.add(new THREE.CylinderGeometry(0.2, 0.5, 9, 4), V(x, y + 4, z), 0, 0.3, S(1), C('#8a8378'));
      break;
    case 'boss_white_elk':
      out.add(new THREE.ConeGeometry(1.6, 5, 5), V(x, y + 2.4, z), 0, 0, S(1), C('#b9c2c7'));
      break;
    case 'boss_lost_lights_turtle':
      out.add(new THREE.SphereGeometry(5, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), V(x, y - 0.3, z), 0, 0, V(1, 0.62, 1.25), C('#55603a'));
      break;
    default:
      out.add(new THREE.CylinderGeometry(0.5, 0.8, 3, 5), V(x, y + 1.4, z), 0, 0, S(1), C('#55412e'));
  }
}

interface View {
  art: LairArt;
  group: THREE.Group | null;
  flowers: THREE.Mesh | null;
  /** LAIR-ART-2: the lantern glass (own material: brightens while awake). */
  glow?: THREE.Mesh;
  fx?: THREE.Points;
  /** LAIR-ART-3: the finish burst (built on the first finish seen) and when it started (s), gentle or not. */
  burst?: THREE.Points;
  burstT?: number;
  burstGentle?: boolean;
  /** LAIR-ART-3: was the boss awake last frame (a finish = awake → calmed / defeated). */
  wasUp?: boolean;
  /** LAIR-ART-4: a calmed lair's night life (fireflies / frost motes). */
  idle?: THREE.Points;
  tris: number;
  pieces: number;
}

export class LairArtLayer {
  private readonly root = new THREE.Group();
  private views: View[] = [];
  private key = '';

  private readonly heightAt: H;

  constructor(scene: THREE.Object3D, heightAt: H) {
    this.heightAt = heightAt;
    this.root.name = 'lair-art';
    scene.add(this.root);
  }

  private build(v: View): void {
    const body = new Parts();
    const glow = new Parts();
    for (const p of v.art.props) addProp(p, this.heightAt, body, glow);
    const g = new THREE.Group();
    g.name = `lair-art:${v.art.id}`;
    const bg = body.merge();
    if (bg) {
      const m = new THREE.Mesh(bg, bodyMat);
      m.receiveShadow = true;
      g.add(m);
      v.tris += bg.getAttribute('position').count / 3;
    }
    const gg = glow.merge();
    if (gg) {
      v.glow = new THREE.Mesh(gg, glowMat.clone());
      g.add(v.glow);
    }
    const fl = new Parts();
    for (const p of v.art.flowers) {
      const from = fl.list.length;
      addProp(p, this.heightAt, fl, fl);
      const base = [p.x, this.heightAt(p.x, p.z), p.z];
      for (let k = from; k < fl.list.length; k++) {
        const geo = fl.list[k]!;
        const n = geo.getAttribute('position').count;
        const b = new Float32Array(n * 3);
        for (let q = 0; q < n; q++) b.set(base, q * 3);
        geo.setAttribute('aBase', new THREE.BufferAttribute(b, 3));
        geo.setAttribute('aDelay', new THREE.BufferAttribute(new Float32Array(n).fill(p.tone), 1));
      }
    }
    const fg = fl.merge();
    if (fg) {
      v.flowers = new THREE.Mesh(fg, flowerMat(v.art.id));
      v.flowers.visible = false;
      g.add(v.flowers);
    }
    v.pieces = v.art.props.length;
    v.group = g;
    this.root.add(g);
    lairArtStats.built++;
  }

  update(state: GameState, cam: THREE.Camera): void {
    const key = `${state.seed}|${state.mapId}|${state.worldV ?? 1}`;
    if (key !== this.key) {
      for (const v of this.views) if (v.group) this.root.remove(v.group);
      this.views = allLairs(state).map((l) => ({ art: lairArt(l), group: null, flowers: null, tris: 0, pieces: 0 }));
      this.key = key;
    }
    const recs = (state.combat as { arenas?: Record<string, { wins?: number }> } | undefined)?.arenas;
    const awake = new Set((state.combat?.bosses ?? []).filter((b) => b.mode !== 'calmed' && b.mode !== 'defeated').map((b) => b.id));
    const t = performance.now() / 1000;
    let fxN = 0;
    const idleIds: string[] = [];
    if (++this.frame % 30 === 1) this.known = new Set(lairMarks(state).map((m) => m.id));
    let shown = 0;
    let pieces = 0;
    let tris = 0;
    let flowers = 0;
    const ids: string[] = [];
    const c = cam.position;
    for (const v of this.views) {
      const near = Math.hypot(v.art.heart.x - c.x, v.art.heart.z - c.z) < LAIR_ART_RANGE;
      if (near && !v.group) this.build(v);
      if (!v.group) continue;
      v.group.visible = near;
      if (!near) continue;
      // LAIR-ART-2: the landmark comes alive while its boss is awake
      const up = awake.has(v.art.id);
      if (v.glow) (v.glow.material as THREE.MeshBasicMaterial).color.setScalar(up ? 1.9 : 1);
      // LAIR-ART-3: the Murk mist also lingers (faintly) in fog while the guardian sleeps; thicker in fog when awake
      const kind = LAIR_FX[v.art.id]?.kind;
      const mist = kind === 'mist' ? mistOpacity(state.weather, up) : 0;
      const live = up || mist > 0;
      if (live && !v.fx) v.fx = this.makeFx(v);
      if (v.fx) {
        v.fx.visible = live;
        if (kind === 'mist') {
          (v.fx.material as THREE.PointsMaterial).opacity = mist;
          lairArtStats.mist = mist;
        }
        if (live) fxN += this.stepFx(v, t, state.wind, state.weather === 'rain' || state.weather === 'storm');
      }
      // LAIR-ART-3: the finish moment — awake last frame, now calmed / defeated
      const done = (state.combat?.bosses ?? []).find((b) => b.id === v.art.id && (b.mode === 'calmed' || b.mode === 'defeated'));
      if (v.wasUp && !up && done) {
        v.burstT = t;
        v.burstGentle = gentle(state);
        lairArtStats.bursts++;
      }
      v.wasUp = up;
      this.stepBurst(v, t);
      const peace = (recs?.[v.art.id]?.wins ?? 0) > 0;
      const age = v.burstT === undefined ? Infinity : t - v.burstT;
      if (v.flowers) {
        v.flowers.visible = peace || age < BURST_SEC;
        const gu = flowerUniforms.get(v.art.id);
        if (gu) gu.value = Math.min(99, age); // LAIR-ART-4: grow in during the burst
        if (age < BURST_SEC) lairArtStats.grow = Math.max(0, age / BURST_SEC);
      }
      // LAIR-ART-4: at night a calmed lair keeps a soft life — fireflies / frost motes; the Turtle's lanterns stay lit
      const night = lairNight(state.timeOfDay);
      const calmNight = peace && night && !up;
      if (v.glow && !up) (v.glow.material as THREE.MeshBasicMaterial).color.setScalar(calmNight ? 1.4 : 1);
      if (calmNight && !v.idle) v.idle = this.makeIdle(v);
      if (v.idle) {
        v.idle.visible = calmNight;
        if (calmNight) this.stepIdle(v, t);
      }
      if (calmNight) idleIds.push(v.art.id);
      shown++;
      pieces += v.pieces;
      tris += v.tris;
      if (peace) flowers++;
      ids.push(v.art.id);
    }
    lairArtStats.shown = shown;
    lairArtStats.pieces = pieces;
    lairArtStats.tris = Math.round(tris);
    lairArtStats.flowers = flowers;
    lairArtStats.ids = ids.join(';');
    lairArtStats.awake = [...awake].filter((id) => ids.includes(id)).join(';');
    lairArtStats.fx = fxN;
    lairArtStats.idle = idleIds.join(';');
    this.updateFar(c);
  }

  private frame = 0;
  private known = new Set<string>();
  private far: THREE.Mesh | null = null;
  private farKey = '';

  /** LAIR-ART-2: known lairs between LAIR_ART_RANGE and LAIR_FAR_RANGE as one merged low silhouette mesh (1 call). */
  private updateFar(c: THREE.Vector3): void {
    const far = this.views.filter((v) => {
      const d = Math.hypot(v.art.heart.x - c.x, v.art.heart.z - c.z);
      return this.known.has(v.art.id) && d >= LAIR_ART_RANGE && d < LAIR_FAR_RANGE;
    });
    const key = far.map((v) => v.art.id).join(';');
    if (key !== this.farKey) {
      this.farKey = key;
      if (this.far) {
        this.root.remove(this.far);
        this.far.geometry.dispose();
        this.far = null;
      }
      const parts = new Parts();
      for (const v of far) farShape(v.art, this.heightAt, parts);
      const g = parts.merge();
      if (g) {
        this.far = new THREE.Mesh(g, bodyMat);
        this.far.name = 'lair-art:far';
        this.root.add(this.far);
      }
      lairArtStats.far = key;
      lairArtStats.farTris = g ? Math.round(g.getAttribute('position').count / 3) : 0;
    }
  }

  private makeFx(v: View): THREE.Points | undefined {
    const fx = LAIR_FX[v.art.id];
    if (!fx || !v.group) return undefined;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fx.n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(fx.n * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: fx.size,
      map: dotTex(),
      color: C(fx.color),
      vertexColors: true,
      transparent: true,
      opacity: fx.opacity,
      depthWrite: false,
      blending: fx.kind === 'rise' || fx.kind === 'glitter' ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true,
    });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    p.name = `lair-fx:${v.art.id}`;
    v.group.add(p);
    return p;
  }

  private makeIdle(v: View): THREE.Points | undefined {
    if (!v.group) return undefined;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(IDLE_N * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(IDLE_N * 3), 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.55, map: dotTex(), color: C(v.art.id === 'boss_white_elk' ? '#e2f4ff' : '#d9ff7e'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    p.frustumCulled = false;
    p.name = `lair-idle:${v.art.id}`;
    v.group.add(p);
    return p;
  }

  private stepIdle(v: View, t: number): void {
    const pos = v.idle!.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = v.idle!.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < IDLE_N; i++) {
      const q = lairIdleAt(v.art, i, t);
      pos.setXYZ(i, q.x, this.heightAt(q.x, q.z) + q.y, q.z);
      col.setXYZ(i, q.b, q.b, q.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  /** LAIR-ART-3: run the finish burst while it lasts (1 Points call, hidden otherwise). */
  private stepBurst(v: View, t: number): void {
    const age = v.burstT === undefined ? Infinity : t - v.burstT;
    const on = age < BURST_SEC;
    if (on && !v.burst && v.group) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURST_N * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(BURST_N * 3), 3));
      v.burst = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.42, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }));
      v.burst.frustumCulled = false;
      v.burst.name = `lair-burst:${v.art.id}`;
      v.group.add(v.burst);
    }
    if (!v.burst) return;
    v.burst.visible = on;
    if (!on) {
      if (lairArtStats.burstNow === v.art.id) lairArtStats.burstNow = '';
      return;
    }
    lairArtStats.burstNow = v.art.id;
    const petals = [C('#f6d24a'), C('#f08cba'), C('#ffffff'), C('#ffb46a'), C('#b9a8ff')];
    const dust = C('#a89a86');
    const pos = v.burst.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = v.burst.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < BURST_N; i++) {
      const q = lairBurstAt(v.art, i, age, !!v.burstGentle);
      pos.setXYZ(i, q.x, this.heightAt(q.x, q.z) + q.y, q.z);
      const c = v.burstGentle ? petals[i % petals.length]! : dust;
      col.setXYZ(i, c.r * q.b, c.g * q.b, c.b * q.b);
    }
    const bm = v.burst.material as THREE.PointsMaterial;
    const blend = v.burstGentle ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (bm.blending !== blend) {
      bm.blending = blend;
      bm.needsUpdate = true;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  private stepFx(v: View, t: number, wind = 0, wet = false): number {
    lairArtStats.wind = wind;
    lairArtStats.wet = wet;
    const pts = v.fx!;
    const pos = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = pts.geometry.getAttribute('color') as THREE.BufferAttribute;
    const n = pos.count;
    for (let i = 0; i < n; i++) {
      const q = lairFxAt(v.art, i, t, wind, wet);
      pos.setXYZ(i, q.x, this.heightAt(q.x, q.z) + q.y, q.z);
      col.setXYZ(i, q.b, q.b, q.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    return n;
  }

  /** QA: where a lair's heart is (e2e camera placement). */
  heartOf(id: string): { x: number; z: number } | null {
    return this.views.find((v) => v.art.id === id)?.art.heart ?? null;
  }
}
