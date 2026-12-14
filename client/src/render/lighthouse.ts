/**
 * GFX-LIGHTHOUSE (LIVEOPS, see lighthouse-model.ts): the Warm Coast lighthouse beside the surf story lantern on Florida worlds.
 * A striped tower (one vertex-coloured mesh), a glazed lantern room (one emissive mesh: the lamp, flashing when a beam sweeps
 * past the camera) and two opposed rotating beams (one additive mesh) lit from dusk to dawn and in fog, rain or a storm.
 * Visual only like landmarks-live (no collision, no raycast). 2 draws by day, 3 when the light burns; nothing on other maps.
 * ?lighthouse=0 off.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { questSites, questSitesV2 } from '@shared/quest-sites.ts';
import { fx } from './fx.ts';
import {
  BAND_H, BANDS, BEAM_LEN, BEAM_TILT, beamYaw, BUILD_M, dayFactor, DROP_M, easeLamp, flashAt, LAMP_Y, lampTarget, LANTERN_SIGNAL, lighthouseOn,
  MAP_ID, SHAFT_FROM, towerSite, type Site,
} from './lighthouse-model.ts';

const WHITE = new THREE.Color(0xf1eee6);
const RED = new THREE.Color(0xb23a2e);
const STONE = new THREE.Color(0x8d877b);
const IRON = new THREE.Color(0x2f3335);
const ROOF = new THREE.Color(0x7c2a22);
const DOOR = new THREE.Color(0x4a3526);

function painted(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const n = g2.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g2.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g2.deleteAttribute(k);
  return g2;
}
const at = (g: THREE.BufferGeometry, y: number): THREE.BufferGeometry => g.translate(0, y, 0);

/** Tower without the glass: plinth, five striped shaft bands (crisp stripes = one cylinder each), gallery, railing, roof, door. */
export function towerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(painted(at(new THREE.CylinderGeometry(3.2, 3.4, SHAFT_FROM, 18), SHAFT_FROM / 2), STONE));
  const r0 = 2.9, r1 = 1.9, top = SHAFT_FROM + BANDS * BAND_H;
  const rAt = (y: number) => r0 + (r1 - r0) * ((y - SHAFT_FROM) / (top - SHAFT_FROM));
  for (let b = 0; b < BANDS; b++) {
    const y0 = SHAFT_FROM + b * BAND_H, y1 = y0 + BAND_H;
    parts.push(painted(at(new THREE.CylinderGeometry(rAt(y1), rAt(y0), BAND_H, 18), (y0 + y1) / 2), b % 2 === 0 ? WHITE : RED));
  }
  parts.push(painted(at(new THREE.CylinderGeometry(2.7, 2.5, 0.35, 18), top + 0.175), IRON)); // gallery slab
  parts.push(painted(at(new THREE.CylinderGeometry(2.6, 2.6, 0.9, 18, 1, true), top + 0.8), IRON)); // railing band
  parts.push(painted(at(new THREE.CylinderGeometry(1.55, 1.55, 0.25, 14), top + 0.48), IRON)); // lantern-room sill
  parts.push(painted(at(new THREE.CylinderGeometry(0.05, 1.8, 1.7, 14), 20.6 + 0.85), ROOF)); // dome roof
  parts.push(painted(at(new THREE.SphereGeometry(0.32, 10, 6), 21.7), IRON)); // ventilator ball
  parts.push(painted(at(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 6), 22.6), IRON)); // lightning rod
  for (let k = 0; k < 6; k++) { // lantern-room mullions
    const a = (k * Math.PI) / 3;
    parts.push(painted(new THREE.BoxGeometry(0.12, 3.0, 0.12).translate(Math.sin(a) * 1.47, 19.1, Math.cos(a) * 1.47), IRON));
  }
  parts.push(painted(new THREE.BoxGeometry(1.1, 2.1, 0.3).translate(0, SHAFT_FROM + 1.05, 2.82), DOOR)); // door, local +z
  parts.push(painted(new THREE.BoxGeometry(0.6, 0.9, 0.2).translate(0, 9.5, rAt(9.5) - 0.02), IRON)); // window
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
}

/** Two opposed beam cones, apex at the origin, along local ±x, as one geometry. v (0 at the lamp, 1 at the far end) in uv.y. */
export function beamGeometry(): THREE.BufferGeometry {
  const one = new THREE.CylinderGeometry(0.5, 11, BEAM_LEN, 20, 1, true);
  one.translate(0, -BEAM_LEN / 2, 0); // apex (radius 0.5) at y = 0, opening toward -y
  one.rotateZ(Math.PI / 2 - BEAM_TILT); // -y → +x, tipped down toward the sea
  const other = one.clone().rotateY(Math.PI);
  const g = mergeGeometries([one, other], false)!;
  // uv.y along the beam (three's cylinder uv.y runs 1 → 0 from top to bottom; recompute from |x|)
  const pos = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < pos.count; i++) uv.setY(i, Math.min(1, Math.abs(pos.getX(i)) / BEAM_LEN));
  return g;
}

const BEAM_VERT = /* glsl */ `
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vView;
  varying float vDist;
  void main() {
    vAlong = uv.y;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    vDist = length(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const BEAM_FRAG = /* glsl */ `
  uniform float uLamp;
  uniform float uMurk;
  uniform float uDay;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vView;
  varying float vDist;
  void main() {
    float edge = pow(abs(dot(normalize(vN), normalize(vView))), 1.6); // soft cone edges
    float fall = pow(1.0 - vAlong, 1.7);
    // a beam is only a faint shaft by daylight (seen in fog or rain), bright at night; both cone walls add up, so keep it low
    float a = uLamp * edge * fall * (0.08 + 0.07 * uMurk) * (1.0 - 0.85 * uDay) * exp(-vDist / 1400.0);
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.72) * a, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Lighthouse {
  readonly group = new THREE.Group();
  /** For specs (window.__tfLighthouse). */
  readonly info = { site: null as Site | null, lamp: 0, target: 0, flash: 0, yaw: 0, built: false, force: null as { lamp?: number; yaw?: number } | null, hidden: false };
  private on: boolean;
  private key = '';
  private tower: THREE.Mesh | null = null;
  private glass: THREE.Mesh | null = null;
  private beams: THREE.Mesh | null = null;
  private glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.15, metalness: 0.1, emissive: 0xffd98a, emissiveIntensity: 0, transparent: true, opacity: 0.85 });
  private beamU = { uLamp: { value: 0 }, uMurk: { value: 0 }, uDay: { value: 0 } };
  private lamp = 0;

  constructor(scene: THREE.Scene, search: string) {
    this.on = lighthouseOn(search);
    this.group.name = 'tf-lighthouse';
    if (this.on) {
      scene.add(this.group);
      (window as unknown as { __tfLighthouse?: unknown }).__tfLighthouse = this.info;
    }
  }

  private build(site: Site): void {
    this.tower = new THREE.Mesh(towerGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 }));
    this.tower.castShadow = true;
    this.tower.receiveShadow = true;
    const glassGeo = new THREE.CylinderGeometry(1.45, 1.45, 2.9, 14, 1, true).translate(0, LAMP_Y, 0);
    this.glass = new THREE.Mesh(glassGeo, this.glassMat);
    this.beams = new THREE.Mesh(beamGeometry(), new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: this.beamU, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    }));
    this.beams.position.y = LAMP_Y;
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 9;
    const pivot = new THREE.Group();
    pivot.name = 'tf-lighthouse-beams';
    pivot.add(this.beams);
    this.group.add(this.tower, this.glass, pivot);
    this.group.position.set(site.x, site.y, site.z);
    this.group.rotation.y = site.face; // local +z (the door) faces the lantern
    this.group.traverse((o) => { o.raycast = () => undefined; });
    this.info.built = true;
  }

  private drop(): void {
    for (const m of [this.tower, this.glass, this.beams]) if (m) { m.geometry.dispose(); m.removeFromParent(); }
    this.group.clear();
    this.tower = this.glass = this.beams = null;
    this.info.built = false;
  }

  update(dt: number, game: Game, cam: THREE.Vector3): void {
    if (!this.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      this.drop();
      this.info.site = null;
      if (st.mapId === MAP_ID) {
        const sites = st.worldV === 2 ? questSitesV2(st.seed, st.mapId) : questSites(1);
        const lantern = sites.find((s) => s.signal === LANTERN_SIGNAL);
        if (lantern) this.info.site = towerSite(lantern, (x, z) => game.heightAt(x, z));
      }
    }
    const site = this.info.site;
    if (!site) return;
    const p = st.player.position;
    const d = Math.hypot(site.x - p.x, site.z - p.z);
    if (!this.tower && d <= BUILD_M) this.build(site);
    else if (this.tower && d > DROP_M) { this.drop(); return; }
    if (!this.tower) return;
    this.group.visible = !this.info.hidden;
    this.info.target = lampTarget(st.timeOfDay, st.weather);
    this.lamp = this.info.force?.lamp ?? easeLamp(this.lamp, this.info.target, dt);
    const yaw = this.info.force?.yaw ?? beamYaw(fx.time.value);
    const local = yaw - site.face; // the pivot turns in the group's (rotated) frame
    (this.beams!.parent as THREE.Object3D).rotation.y = local;
    const viewYaw = Math.atan2(cam.x - site.x, cam.z - site.z);
    // beam along local +x: world azimuth (atan2(dx, dz)) of +x after a yaw y is y + π/2
    const flash = flashAt(yaw + Math.PI / 2, viewYaw) * this.lamp;
    this.beamU.uLamp.value = this.lamp;
    this.beamU.uMurk.value = st.weather === 'fog' || st.weather === 'rain' || st.weather === 'storm' ? 1 : 0;
    this.beamU.uDay.value = Math.min(1, dayFactor(st.timeOfDay) * 2.5);
    this.beams!.visible = this.lamp > 0.02;
    this.glassMat.emissiveIntensity = this.lamp * (0.9 + 5 * flash);
    this.info.lamp = this.lamp;
    this.info.flash = flash;
    this.info.yaw = yaw;
  }
}
