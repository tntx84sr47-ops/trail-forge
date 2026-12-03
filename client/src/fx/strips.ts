import * as THREE from 'three';
import type { GameEvent } from '@shared/index.ts';
import { assetUrl } from '../ui/art';
import { pictureUrl } from '../assets/manifest';

/** Painted effect ribbons (assets/fx/fx_<name>.png): 6 frames of 256 px, drawn once into one small atlas. */
export const STRIP_NAMES = [
  'craft_sparks',
  'craft_golden_burst',
  'footstep_dust',
  'water_splash',
  'wood_chips',
  'leaves_chop',
  'stone_chips',
  'level_up_ring',
  'scare_lines',
  'capture_success',
  'dart_hit',
] as const;
export type StripName = (typeof STRIP_NAMES)[number];

interface StripDef {
  /** Billboard height in metres. */
  size: number;
  fps: number;
  /** Additive glow (sparks, rings) instead of normal alpha. */
  add: boolean;
  /** Metres per second the sprite drifts up. */
  rise: number;
  /** End size multiplier. */
  grow: number;
}
const DEFS: Record<StripName, StripDef> = {
  craft_sparks: { size: 1.3, fps: 10, add: true, rise: 0.3, grow: 1.1 },
  craft_golden_burst: { size: 2.2, fps: 10, add: true, rise: 0.4, grow: 1.25 },
  footstep_dust: { size: 1.1, fps: 10, add: false, rise: 0.25, grow: 1.35 },
  water_splash: { size: 1.7, fps: 10, add: false, rise: 0.1, grow: 1.2 },
  wood_chips: { size: 1.4, fps: 10, add: false, rise: 0.2, grow: 1.15 },
  leaves_chop: { size: 1.8, fps: 9, add: false, rise: -0.3, grow: 1.1 },
  stone_chips: { size: 1.3, fps: 10, add: false, rise: 0.1, grow: 1.15 },
  level_up_ring: { size: 3.2, fps: 8, add: true, rise: 0.9, grow: 1.3 },
  scare_lines: { size: 1.3, fps: 10, add: true, rise: 0.4, grow: 1.1 },
  capture_success: { size: 3, fps: 9, add: true, rise: 0.5, grow: 1.2 },
  dart_hit: { size: 1.2, fps: 12, add: true, rise: 0.1, grow: 1.2 },
};

const FRAMES = 6;
const FRAME_PX = 128;
export const MAX_STRIP_SPRITES = 40;

const VERT = /* glsl */ `
  attribute vec3 iPos;
  attribute vec4 iData; // size, row, frame, alpha
  attribute float iAdd;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vAdd;
  uniform float rows;
  void main() {
    float frame = floor(iData.z);
    vUv = vec2((frame + uv.x) / ${FRAMES}.0, 1.0 - (iData.y + 1.0 - uv.y) / rows);
    vAlpha = iData.w;
    vAdd = iAdd;
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    mv.xy += position.xy * iData.x;
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = /* glsl */ `
  uniform sampler2D atlas;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vAdd;
  void main() {
    vec4 c = texture2D(atlas, vUv);
    float a = c.a * vAlpha;
    if (a < 0.01) discard;
    // premultiplied: vAdd = 1 turns the blend into additive glow
    gl_FragColor = vec4(c.rgb * a, a * (1.0 - vAdd));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface Live {
  name: StripName;
  def: StripDef;
  row: number;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  size: number;
}

/** Billboard particles from the painted ribbons: one draw call, at most 40 live sprites, 8-12 fps frame playback. */
export class SpriteStrips {
  private readonly mesh: THREE.Mesh;
  private readonly iPos: THREE.InstancedBufferAttribute;
  private readonly iData: THREE.InstancedBufferAttribute;
  private readonly iAdd: THREE.InstancedBufferAttribute;
  private readonly live: (Live | null)[] = new Array(MAX_STRIP_SPRITES).fill(null);
  private next = 0;
  private ready = false;
  private lastSpawn: Partial<Record<StripName, number>> = {};
  private clock = 0;
  readonly stats = { spawned: 0, active: 0, ready: false, byName: {} as Partial<Record<StripName, number>> };

  constructor(scene: THREE.Scene) {
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STRIP_SPRITES * 3), 3);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STRIP_SPRITES * 4), 4);
    this.iAdd = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STRIP_SPRITES), 1);
    for (const a of [this.iPos, this.iData, this.iAdd]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.iPos);
    geo.setAttribute('iData', this.iData);
    geo.setAttribute('iAdd', this.iAdd);
    geo.instanceCount = MAX_STRIP_SPRITES;
    const mat = new THREE.ShaderMaterial({
      uniforms: { atlas: { value: null }, rows: { value: STRIP_NAMES.length } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    scene.add(this.mesh);
    void this.loadAtlas(mat);
  }

  private async loadAtlas(mat: THREE.ShaderMaterial): Promise<void> {
    const canvas = document.createElement('canvas');
    canvas.width = FRAME_PX * FRAMES;
    canvas.height = FRAME_PX * STRIP_NAMES.length;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await Promise.all(
      STRIP_NAMES.map(
        (name, row) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, 0, row * FRAME_PX, FRAME_PX * FRAMES, FRAME_PX);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = pictureUrl(assetUrl(`fx/fx_${name}.png`)); // P1: WebP/AVIF at 768 px (atlas cells are 128)
          }),
      ),
    );
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    mat.uniforms.atlas!.value = tex;
    this.ready = true;
    this.stats.ready = true;
  }

  /** Plays one ribbon once at a world position. Dropped until the atlas is ready; oldest sprite is recycled at 40. */
  spawn(name: StripName, x: number, y: number, z: number, scale = 1): void {
    if (!this.ready) return;
    const gap = name === 'footstep_dust' ? 0.12 : 0.05;
    if (this.clock - (this.lastSpawn[name] ?? -9) < gap) return;
    this.lastSpawn[name] = this.clock;
    const def = DEFS[name];
    const i = this.next++ % MAX_STRIP_SPRITES;
    this.live[i] = {
      name,
      def,
      row: STRIP_NAMES.indexOf(name),
      x: x + (Math.random() - 0.5) * 0.15,
      y,
      z: z + (Math.random() - 0.5) * 0.15,
      age: 0,
      life: FRAMES / def.fps,
      size: def.size * scale,
    };
    this.stats.spawned++;
    this.stats.byName[name] = (this.stats.byName[name] ?? 0) + 1;
  }

  handle(ev: GameEvent, player: { x: number; y: number; z: number }): void {
    switch (ev.type) {
      case 'craftHit':
        this.spawn('craft_sparks', ev.x, ev.y + 0.2, ev.z);
        break;
      case 'craft':
        if (ev.x !== undefined && ev.y !== undefined && ev.z !== undefined) this.spawn('craft_golden_burst', ev.x, ev.y + 0.8, ev.z);
        break;
      case 'gatherHit':
        if (ev.kind === 'tree') {
          this.spawn('wood_chips', ev.x, ev.y, ev.z);
          this.spawn('leaves_chop', ev.x, ev.y + 1.2, ev.z, ev.felled ? 1.5 : 1);
        } else if (ev.kind === 'stone' || ev.kind === 'scrap') {
          this.spawn('stone_chips', ev.x, ev.y, ev.z);
        }
        break;
      case 'splash':
        this.spawn('water_splash', player.x, player.y + 0.4, player.z);
        break;
      case 'capture':
        this.spawn('capture_success', player.x, player.y + 1.4, player.z);
        break;
      case 'toast':
        if (ev.key === 'toast.level_up') this.spawn('level_up_ring', player.x, player.y + 0.1, player.z);
        break;
      case 'fx':
        if (ev.name === 'hit') this.spawn('dart_hit', ev.x, ev.y, ev.z);
        break;
      default:
        break;
    }
  }

  update(dt: number): void {
    this.clock += dt;
    let active = 0;
    for (let i = 0; i < MAX_STRIP_SPRITES; i++) {
      const s = this.live[i];
      if (!s) {
        this.iData.setW(i, 0);
        continue;
      }
      s.age += dt;
      if (s.age >= s.life) {
        this.live[i] = null;
        this.iData.setW(i, 0);
        continue;
      }
      active++;
      const k = s.age / s.life;
      const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      s.y += s.def.rise * dt;
      this.iPos.setXYZ(i, s.x, s.y, s.z);
      this.iData.setXYZW(i, s.size * (1 + (s.def.grow - 1) * k), s.row, Math.min(FRAMES - 1, s.age * s.def.fps), fade);
      this.iAdd.setX(i, s.def.add ? 1 : 0);
    }
    this.stats.active = active;
    this.mesh.visible = active > 0;
    if (active > 0) {
      this.iPos.needsUpdate = true;
      this.iData.needsUpdate = true;
      this.iAdd.needsUpdate = true;
    }
  }
}
