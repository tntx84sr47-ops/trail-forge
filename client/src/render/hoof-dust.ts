/**
 * Dust at the hooves while riding. The pace picks how many puffs and how big.
 * This does not move the legs — the gait animation is untouched.
 */
import * as THREE from 'three';
import { hoofPuff, type RideGear } from '@shared/ride-controls.ts';

const N = 36;

type RideState = {
  player?: { mounted?: boolean; rideGear?: RideGear; position?: { x: number; y: number; z: number } };
  horses?: { mounted?: boolean; x: number; y: number; z: number }[];
};

export class HoofDust {
  private readonly geo = new THREE.BufferGeometry();
  private readonly pos = new Float32Array(N * 3);
  private readonly life = new Float32Array(N);
  private readonly vel = new Float32Array(N * 3);
  private readonly size = new Float32Array(N);
  private readonly points: THREE.Points;
  private index = 0;
  private wait = 0;
  private lx = 0;
  private lz = 0;
  private has = false;

  constructor(parent: THREE.Object3D) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('life', new THREE.BufferAttribute(this.life, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: `attribute float life; attribute float size; varying float vLife;
        void main(){ vLife=life; vec4 p=modelViewMatrix*vec4(position,1.0);
          gl_Position=projectionMatrix*p; gl_PointSize=clamp(size*90.0/max(1.0,-p.z),1.5,14.0); }`,
      fragmentShader: `varying float vLife;
        void main(){ float a=max(0.0,1.0-length(gl_PointCoord-0.5)*2.0)*vLife*0.55;
          if(a<0.02) discard; gl_FragColor=vec4(0.62,0.48,0.30,a); }`,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.raycast = () => {};
    this.points.visible = false;
    parent.add(this.points);
  }

  update(dt: number, state: unknown): void {
    const s = state as RideState;
    const p = s?.player;
    const horse = s?.horses?.find((h) => h.mounted);
    let speed = 0;
    if (p?.position) {
      if (this.has && dt > 0) speed = Math.hypot(p.position.x - this.lx, p.position.z - this.lz) / dt;
      this.lx = p.position.x;
      this.lz = p.position.z;
      this.has = true;
    }
    this.wait -= dt;
    const puff = p?.mounted && horse ? hoofPuff(p.rideGear, speed) : null;
    if (puff && this.wait <= 0 && horse) {
      this.wait = puff.n >= 4 ? 0.1 : puff.n >= 3 ? 0.16 : puff.n >= 2 ? 0.28 : 0.42;
      for (let j = 0; j < puff.n; j++) {
        const i = this.index++ % N;
        const k = i * 3;
        const a = (j / puff.n) * Math.PI * 2;
        this.pos[k] = horse.x + Math.cos(a) * 0.28;
        this.pos[k + 1] = horse.y + 0.08;
        this.pos[k + 2] = horse.z + Math.sin(a) * 0.28;
        this.vel[k] = Math.cos(a) * (0.4 + puff.size);
        this.vel[k + 1] = 0.35 + puff.size * 0.4;
        this.vel[k + 2] = Math.sin(a) * (0.4 + puff.size);
        this.life[i] = 1;
        this.size[i] = puff.size;
      }
    }
    let active = false;
    for (let i = 0; i < N; i++) {
      if (!(this.life[i]! > 0)) continue;
      const k = i * 3;
      this.life[i] = Math.max(0, this.life[i]! - dt * 1.8);
      this.pos[k] = this.pos[k]! + this.vel[k]! * dt;
      this.pos[k + 1] = this.pos[k + 1]! + this.vel[k + 1]! * dt;
      this.pos[k + 2] = this.pos[k + 2]! + this.vel[k + 2]! * dt;
      this.vel[k + 1] = this.vel[k + 1]! - 1.2 * dt;
      active = active || this.life[i]! > 0;
    }
    this.points.visible = active;
    if (active) {
      this.geo.attributes.position!.needsUpdate = true;
      this.geo.attributes.life!.needsUpdate = true;
      this.geo.attributes.size!.needsUpdate = true;
    }
  }
}
