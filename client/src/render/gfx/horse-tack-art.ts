/** HORSE-2 art: procedural tack fitted to createHorseMesh (+X forward, Y up).
 * No gameplay or save mutation. One vertex-colour mesh per moving anchor.
 * Build only when the equipped visual ids change, never on an animation tick.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GEAR_SLOTS, HORSE_GEAR, gearForLegacy, type GearSlot } from '@shared/horse-gear.ts';

export type TackLook = Partial<Record<GearSlot, string>>;
type Anchor = 'body' | 'head' | 'foot0' | 'foot1' | 'foot2' | 'foot3';
type SetName = 'work' | 'trail' | 'parade';
type P = [number, number, number];
const PALETTE = {
  work: { leather: 0x735039, textile: 0x9c926b, trim: 0x4c3727, metal: 0x77736a },
  trail: { leather: 0x493329, textile: 0x526457, trim: 0xab8053, metal: 0x858d8b },
  parade: { leather: 0x512d30, textile: 0x8a3944, trim: 0xc2a46b, metal: 0xd5b477 },
} as const;
export const TACK_ART_TRIANGLE_LIMIT = 2400;
export const TACK_ART_ANCHORS: Anchor[] = ['body', 'head', 'foot0', 'foot1', 'foot2', 'foot3'];

export function normalizeTackLook(look: TackLook): TackLook {
  const out: TackLook = {};
  for (const slot of GEAR_SLOTS) {
    const raw = look[slot];
    if (!raw) continue;
    const id = HORSE_GEAR[raw] ? raw : gearForLegacy(raw);
    if (id && HORSE_GEAR[id]?.slot === slot) out[slot] = id;
  }
  return out;
}
export function tackArtKey(look: TackLook): string {
  const l = normalizeTackLook(look);
  return GEAR_SLOTS.map(slot => l[slot] ?? '').join('|');
}

class Builder {
  readonly parts: Record<Anchor, THREE.BufferGeometry[]> = {
    body: [], head: [], foot0: [], foot1: [], foot2: [], foot3: [],
  };
  add(a: Anchor, g: THREE.BufferGeometry, color: number, p: P, r: P = [0,0,0], s: P = [1,1,1]) {
    const v = g.index ? g.toNonIndexed() : g.clone();
    g.dispose();
    v.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    v.deleteAttribute('uv');
    const n = v.getAttribute('position').count;
    const c = new THREE.Color(color);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r,c.g,c.b], i * 3);
    v.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts[a].push(v);
  }
  box(a: Anchor, color: number, p: P, size: P, r: P = [0,0,0]) {
    this.add(a, new THREE.BoxGeometry(...size), color, p, r);
  }
  oval(a: Anchor, color: number, p: P, size: P, r: P = [0,0,0]) {
    this.add(a, new THREE.SphereGeometry(1, 8, 5), color, p, r, size);
  }
  bar(a: Anchor, color: number, from: P, to: P, radius: number) {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const axis = end.clone().sub(start);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0,1,0), axis.clone().normalize()));
    this.add(a, new THREE.CylinderGeometry(radius,radius,axis.length(),5,1), color,
      [mid.x,mid.y,mid.z], [e.x,e.y,e.z]);
  }
  band(a: Anchor, color: number, p: P, rx: number, ry: number, tube: number, r: P, arc = Math.PI * 2) {
    this.add(a, new THREE.TorusGeometry(1, tube, 4, 10, arc), color,p,r,[rx,ry,Math.min(rx,ry)]);
  }
  // Drape over the barrel, rather than a rigid cube. Front/back hem is integrated in the same mesh.
  cloth(color: number, trim: number, x: number, length: number, drop: number, radius: number) {
    const positions: number[] = [], cols: number[] = [];
    const n = 10;
    const point = (t: number, u: number): P => [x + u*length/2, 1.23 + Math.cos(t)*0.41, Math.sin(t)*radius];
    const vertex = (p: P, c: THREE.Color) => {positions.push(...p);cols.push(c.r,c.g,c.b);};
    for(let i=0;i<n;i++){
      const t0=-drop+2*drop*i/n,t1=-drop+2*drop*(i+1)/n;
      for(let j=0;j<3;j++){
        const u0=-1+2*j/3,u1=-1+2*(j+1)/3;
        const c=new THREE.Color(i===0||i===n-1||j===0||j===2?trim:color);
        const a=point(t0,u0),b=point(t0,u1),d=point(t1,u0),e=point(t1,u1);
        for(const p of [a,d,b,b,d,e,b,d,a,e,d,b]) vertex(p,c);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
    g.computeVertexNormals();
    this.parts.body.push(g);
  }
}

function addPiece(b: Builder, slot: GearSlot, set: SetName) {
  const p = PALETTE[set], fancy = set === 'parade', trail = set === 'trail';
  switch(slot){
    case 'saddle':
      b.oval('body',p.leather,[-.06,1.66,0],[.34,.11,.25]);
      b.oval('body',p.trim,[-.30,1.75,0],[.12,.13,.24],[0,0,-.25]);
      b.oval('body',p.leather,[.20,1.73,0],[.12,.14,.20]);
      if(!fancy) b.bar('body',p.trim,[.23,1.76,0],[.23,1.90,0],.045);
      for(const z of [-.23,.23]){
        b.box('body',p.leather,[-.09,1.43,z],[.30,.40,.035],[0,0,-.12]);
        b.box('body',p.metal,[.05,1.37,z*1.1],[.07,.08,.022]);
      }
      break;
    case 'stirrups':
      for(const z of [-.40,.40]){
        b.bar('body',p.leather,[-.05,1.60,z*.55],[-.02,1.13,z],.026);
        b.band('body',p.metal,[-.02,1.05,z],.11,.14,.19,[0,0,0]);
        b.box('body',p.trim,[-.02,.94,z],[.19,.045,.10]);
      }
      break;
    case 'horseshoes':
      for(let i=0;i<4;i++){
        const a = TACK_ART_ANCHORS[i+2]!;
        b.band(a,p.metal,[0,-1.12,0],.083,.083,.17,[Math.PI/2,0,Math.PI/4],Math.PI*1.65);
        if(trail) for(const z of [-.05,.05]) b.box(a,p.metal,[0,-1.145,z],[.045,.035,.027]);
      }
      break;
    case 'bridle':
      // Local to animated head: noseband and crown strap plus cheek pieces, no floating static headgear.
      b.band('head',p.leather,[.32,-.045,0],.112,.112,.19,[0,Math.PI/2,0]);
      b.band('head',p.trim,[.025,.035,0],.175,.17,.13,[0,Math.PI/2,0]);
      for(const z of [-.12,.12]){
        b.bar('head',p.leather,[.01,.12,z],[.32,-.045,z*.80],.022);
        b.band('head',p.metal,[.32,-.07,z*.9],.045,.045,.21,[0,0,0]);
      }
      break;
    case 'blanket':
      b.cloth(p.textile,p.trim,-.10,fancy?.92:.76,fancy?1.65:1.28,.45);
      if(fancy) for(const z of [-.44,.44]) b.box('body',p.trim,[-.10,1.22,z],[.44,.055,.035]);
      break;
    case 'saddlebags':
      for(const z of [-.44,.44]){
        b.oval('body',p.textile,[-.49,1.35,z],[.23,.20,.13]);
        b.box('body',p.leather,[-.48,1.45,z],[.33,.09,.24]);
        b.box('body',p.trim,[-.48,1.33,z*1.24],[.045,.23,.03]);
        b.box('body',p.metal,[-.48,1.38,z*1.28],[.075,.065,.035]);
      }
      b.add('body',new THREE.CylinderGeometry(.085,.085,.50,9),p.textile,[-.55,1.72,0],[Math.PI/2,0,0]);
      break;
    case 'barding':
      b.cloth(p.textile,p.trim,-.38,.95,1.96,.48);
      for(const z of [-.47,.47]){
        for(let i=0;i<(trail?3:2);i++)
          b.box('body',trail?p.leather:p.trim,[-.72+i*.27,1.22,z],[.22,.20,.045],[0,0,-.13]);
      }
      break;
    case 'head':
      if(trail) b.oval('head',p.leather,[.16,.12,0],[.20,.07,.13],[0,0,-.32]);
      else {
        b.bar('head',p.trim,[.01,.16,0],[.01,.30,0],.03);
        b.oval('head',p.textile,[.01,.33,0],[fancy?.12:.07,.16,.045],[0,0,.28]);
      }
      break;
  }
}

export interface TackArt { meshes: Partial<Record<Anchor, THREE.Mesh>>; triangles: number; dispose(): void }
export function buildHorseTackArt(look: TackLook): TackArt {
  const b=new Builder(), normalized=normalizeTackLook(look);
  for(const slot of GEAR_SLOTS){
    const id=normalized[slot];
    if(id) addPiece(b,slot,HORSE_GEAR[id]!.set);
  }
  const meshes: TackArt['meshes']={};
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.04});
  let triangles=0;
  for(const a of TACK_ART_ANCHORS){
    const parts=b.parts[a];
    if(!parts.length) continue;
    const g=mergeGeometries(parts,false);
    for(const part of parts) part.dispose();
    if(!g) continue;
    triangles+=g.getAttribute('position').count/3;
    const mesh=new THREE.Mesh(g,mat);
    mesh.name='horse2-tack-'+a;
    mesh.userData.noRigBatch=true;
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    meshes[a]=mesh;
  }
  return {meshes,triangles,dispose(){
    for(const mesh of Object.values(meshes)){mesh.removeFromParent();mesh.geometry.dispose();}
    mat.dispose();
  }};
}

const active = new WeakMap<THREE.Group,{key:string; art:TackArt; cleanup:()=>void}>();
/** Pass an explicit look; empty means no new tack. Legacy base tack visibility is owned by WORLD. */
export function setHorseTackArt(root: THREE.Group, look: TackLook): TackArt {
  const key=tackArtKey(look), prev=active.get(root);
  if(prev?.key===key) return prev.art;
  prev?.cleanup();
  const art=buildHorseTackArt(look);
  for(const a of TACK_ART_ANCHORS){
    const mesh=art.meshes[a];
    if(!mesh) continue;
    const parent=a==='body'?root:a==='head'?root.userData.motionHead:root.userData.motionLegs?.[Number(a.slice(4))];
    if(parent instanceof THREE.Object3D) parent.add(mesh);
  }
  const cleanup=()=>{
    root.removeEventListener('removed',cleanup);
    art.dispose();
    active.delete(root);
  };
  root.addEventListener('removed',cleanup);
  active.set(root,{key,art,cleanup});
  return art;
}
export function clearHorseTackArt(root: THREE.Group):void {active.get(root)?.cleanup();}
