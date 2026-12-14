/**
 * GFX-RAINBOW (LIVEOPS, rules in rainbow-model.ts): an optical rainbow after rain, centred on the anti-solar point with a
 * violet→red primary bow at 40.5–42.4°, the brighter sky inside it and a faint reversed secondary bow at 50–53.5°. Seen only
 * while the sun is below ~42° (mornings and evenings). One additive band mesh around the camera (1 draw, drawn only while
 * the bow shows); nearer terrain, trees and buildings hide it, the far landscape and the sky do not.
 * Replaces the look of weather.ts's single peach torus (hidden from here; ?rainbow=0 brings it back). Timer: state.rainbowT.
 */
import * as THREE from 'three';
import { MESH_IN, MESH_OUT, RAINBOW_GLSL, rainbowOn, stepAmount, sunAllows, sunElevation, sunVec } from './rainbow-model.ts';

const R = 320;
const SEGMENTS = 96;
const ROWS = 13;

/** A cone band around local -z from MESH_IN to MESH_OUT degrees, radius R; attribute aDeg = angle from the axis. */
export function bandGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const deg: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= ROWS; r++) {
    const d = MESH_IN + ((MESH_OUT - MESH_IN) * r) / ROWS;
    const th = (d * Math.PI) / 180;
    for (let s = 0; s <= SEGMENTS; s++) {
      const ph = (s / SEGMENTS) * Math.PI * 2;
      pos.push(Math.sin(th) * Math.cos(ph) * R, Math.sin(th) * Math.sin(ph) * R, -Math.cos(th) * R);
      deg.push(d);
    }
  }
  const row = SEGMENTS + 1;
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < SEGMENTS; s++) {
    const a = r * row + s, b = a + 1, c = a + row, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aDeg', new THREE.Float32BufferAttribute(deg, 1));
  g.setIndex(idx);
  return g;
}

const VERT = /* glsl */ `
  attribute float aDeg;
  varying float vDeg;
  void main() {
    vDeg = aDeg;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAG = /* glsl */ `
  uniform float uAmount;
  varying float vDeg;
  ${RAINBOW_GLSL}
  void main() {
    vec3 c = tfBow(vDeg) * uAmount * 0.2;
    if (max(c.r, max(c.g, c.b)) < 0.002) discard;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Rainbow {
  /** For specs (window.__tfRainbow): amount after the sun rule, sun elevation, timer seconds since it ended, A/B hooks. */
  readonly info = { amount: 0, raw: 0, sunElev: 0, since: 1e9, force: null as number | null, hidden: false };
  readonly mesh: THREE.Mesh;
  private on: boolean;
  private amount = 0;
  private u = { uAmount: { value: 0 } };
  private anti = new THREE.Vector3();
  private readonly oldBow: THREE.Object3D;
  private static readonly AXIS = new THREE.Vector3(0, 0, -1);

  constructor(scene: THREE.Scene, search: string, oldBow: THREE.Object3D) {
    this.oldBow = oldBow;
    this.on = rainbowOn(search);
    this.mesh = new THREE.Mesh(bandGeometry(), new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    }));
    this.mesh.name = 'tf-rainbow';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    this.mesh.raycast = () => undefined;
    if (this.on) {
      scene.add(this.mesh);
      (window as unknown as { __tfRainbow?: unknown }).__tfRainbow = this.info;
    }
  }

  /** After weather.update (which shows its torus): hide the torus and place / fade the optical bow. */
  update(dt: number, timeOfDay: number, weather: string, rainbowT: number, cam: THREE.Vector3): void {
    if (!this.on) return;
    this.oldBow.visible = false;
    const st = stepAmount(this.amount, this.info.since, rainbowT, weather, dt);
    this.amount = st.amount;
    this.info.since = st.since;
    const elev = sunElevation(timeOfDay);
    const a = this.info.force ?? this.amount * sunAllows(elev);
    this.info.amount = a;
    this.info.raw = this.amount;
    this.info.sunElev = elev;
    this.mesh.visible = a > 0.01 && !this.info.hidden;
    if (!this.mesh.visible) return;
    const s = sunVec(timeOfDay);
    this.anti.set(-s.x, -s.y, -s.z);
    this.mesh.quaternion.setFromUnitVectors(Rainbow.AXIS, this.anti);
    this.mesh.position.copy(cam);
    this.u.uAmount.value = a;
  }
}
