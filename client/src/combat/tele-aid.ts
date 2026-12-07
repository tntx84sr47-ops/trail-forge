/**
 * CQ4-6 — high-contrast telegraph overlay (accessibility). Drawn on top of the base decal (client/src/mobs/telegraphs.ts,
 * not a COMBAT file) with the same shape maths, only while the contrast or colorblind switch is on (tele-aid-rules.ts):
 * a black outer and a white inner outline, dark world-space hatching (denser where the strike has already «filled»), and a
 * white front line that sweeps with the time left. Colour-free: readable for every kind of colour vision.
 * One instanced mesh, 8 slots, one draw call only while a telegraph is shown with the aid on; no per-frame allocations.
 */
import * as THREE from 'three';

const MAX = 8;
export interface AidSpec {
  shape: 'circle' | 'cone' | 'strip';
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  length: number;
  angle: number;
  duration: number;
  family: boolean;
}

const VERT = `attribute vec4 iT;attribute vec4 iP;varying vec2 vUv;varying vec4 vT;varying vec4 vP;varying vec2 vW;
void main(){vUv=uv*2.0-1.0;vT=iT;vP=iP;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);vW=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `varying vec2 vUv;varying vec4 vT;varying vec4 vP;varying vec2 vW;
void main(){if(vT.w<=0.0)discard;vec2 p=vUv;float limit=length(p);float fill=limit;
if(vT.x==1.0){p.y=-p.y;float a=abs(atan(p.x,max(.0001,p.y)));limit=max(length(p),a/max(.01,vP.x));if(p.y<0.0)discard;fill=length(p);}
else if(vT.x==2.0){limit=max(abs(p.x),abs(p.y));fill=(p.y+1.0)*.5;}
if(limit>1.0)discard;
vec3 c=vec3(1.0);float al=0.0;
if(limit>.93){c=vec3(.02);al=.9;}
else if(limit>.86){c=vec3(1.0);al=.92;}
else{float hatch=step(.5,fract((vW.x+vW.y)*1.3));float front=1.0-smoothstep(0.0,.04,abs(fill-vT.y));
if(hatch>.5){c=vec3(.04);al=fill<vT.y?.38:.16;}
if(front>0.0){c=mix(c,vec3(1.0),front);al=max(al,.85*front);}}
gl_FragColor=vec4(c,al*vT.w);}`;

export class TeleAid {
  readonly mesh: THREE.InstancedMesh;
  private readonly attrs: THREE.InstancedBufferAttribute;
  private readonly params: THREE.InstancedBufferAttribute;
  private readonly left = new Float32Array(MAX);
  private readonly duration = new Float32Array(MAX);
  private readonly tmp = new THREE.Object3D();
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    this.attrs = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.params = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    geo.setAttribute('iT', this.attrs);
    geo.setAttribute('iP', this.params);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: FRAG });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.name = 'b1-tele-aid';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2; // over the base decal
    scene.add(this.mesh);
  }

  /** Mirror of Telegraphs.spawn (same placement, same minimum time). */
  spawn(s: AidSpec): void {
    let i = this.left.indexOf(0);
    if (i < 0) i = this.cursor++ % MAX;
    const t = Math.max(s.family ? 1.2 : 0.6, s.duration);
    this.left[i] = this.duration[i] = t;
    this.tmp.position.set(s.x, s.y + 0.045, s.z);
    this.tmp.rotation.set(0, s.yaw, 0);
    this.tmp.scale.set(s.radius, 1, s.shape === 'strip' ? s.length * 0.5 : s.radius);
    this.tmp.updateMatrix();
    this.mesh.setMatrixAt(i, this.tmp.matrix);
    this.attrs.setXYZW(i, s.shape === 'circle' ? 0 : s.shape === 'cone' ? 1 : 2, 0, 0, 1);
    this.params.setXYZW(i, s.angle * 0.5, s.length, 0, 0);
    this.mesh.visible = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.attrs.needsUpdate = true;
    this.params.needsUpdate = true;
  }

  /** Turning the aid off mid-telegraph hides the overlay at once. */
  update(dt: number, on: boolean): void {
    let active = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.left[i]! <= 0) continue;
      this.left[i] = Math.max(0, this.left[i]! - Math.max(0, dt));
      this.attrs.setY(i, 1 - this.left[i]! / this.duration[i]!);
      this.attrs.setW(i, this.left[i]! > 0 ? 1 : 0);
      if (this.left[i]! > 0) active++;
    }
    this.mesh.visible = on && active > 0;
    this.attrs.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
