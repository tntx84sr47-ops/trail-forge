import * as THREE from 'three';
import type { NpcState } from '@shared/index.ts';
import { attachNpcCostume } from '../render/gfx/npc-profession-costume';
import type { NpcWardrobe } from '../render/gfx/npc-art-recipes';
import { npcHash } from './npc-style';
import { fitVillagerCostume, tunicRadiusAt, TUNIC_DEPTH } from './npc-costume-fit';

/** LEAD ART-INT-1 (owner 2026-12-09: "I do not see most of what ChatGPT made in the game"): the profession costume candidate
 *  (npc-profession-costume.ts: shawl / apron / vest / sash / collar / tunic) drawn on the live villagers. It is cosmetic base clothing only:
 *  one vertex-coloured mesh in the torso (merged into the villager's batch by mergeStatic/batchRig, so no extra draw call), no tools, no bags.
 *  Villagers that already wear their own apron or vest (mason, builder, guard) keep it and get no costume. Off with ?npccostume=0. */
export function npcCostumeOn(): boolean {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('npccostume') !== '0';
}

/** e2e / bench read: how many villager costumes were made, by wardrobe. */
export const costumeStats: { made: number; by: Record<string, number> } = { made: 0, by: {} };
if (typeof window !== 'undefined') (window as unknown as { __tfNpcCostume?: unknown }).__tfNpcCostume = costumeStats;

const BY_JOB: Record<string, NpcWardrobe[]> = {
  lumberjack: ['woodcutter'], forager: ['herbalist'], hunter: ['woodcutter'], fisher: ['fisher'], farmer: ['farmer'],
  trader: ['merchant', 'market'],
};
const ELDERS: NpcWardrobe[] = ['lake_elder', 'wood_elder', 'horse_elder', 'mine_elder', 'coast_elder'];
/** Professions whose villager mesh already has its own chest garment (npc-look.ts gear block). */
const OWN_GARMENT = new Set(['mason', 'builder', 'guard']);

export function wardrobeFor(n: Pick<NpcState, 'profession' | 'role'>, h: number): NpcWardrobe | null {
  if (n.role === 'child' || n.profession === 'child') return 'child';
  if (n.role === 'elder' || n.profession === 'elder') return ELDERS[Math.floor(h * ELDERS.length) % ELDERS.length]!;
  if (OWN_GARMENT.has(n.profession)) return null;
  if (n.role === 'rancher') return 'horsekeeper';
  const l = BY_JOB[n.profession];
  return l ? l[Math.floor(h * l.length) % l.length]! : null;
}

/** Split long edges before nonlinear projection; otherwise a face can chord
 * through the torso even when every corner clears it. Preserve per-vertex color
 * and UV, with adaptive curvature and clearance checks. Only the live NPC adapter is affected. */
function fitLiveGeometry(source: THREE.BufferGeometry, female: boolean): THREE.BufferGeometry {
  const src=source.index?source.toNonIndexed():source;
  const p=src.getAttribute('position'), colors=src.getAttribute('color'), uv=src.getAttribute('uv');
  type V=[number,number,number,number,number,number,number,number];
  const get=(i:number):V=>[p.getX(i),p.getY(i),p.getZ(i),colors.getX(i),colors.getY(i),colors.getZ(i),uv?.getX(i)??0,uv?.getY(i)??0];
  const positions:number[]=[],rgb:number[]=[],tex:number[]=[];
  type P=[number,number,number];
  type Node={v:V;p:P};
  const node=(v:V):Node=>({v,p:fitVillagerCostume(v[0],v[1],v[2],female)});
  const mix=(a:V,b:V):V=>a.map((x,i)=>(x+b[i]!)*.5) as V;
  const mid=(a:Node,b:Node)=>node(mix(a.v,b.v));
  const center=(a:Node,b:Node,c:Node)=>node(a.v.map((x,i)=>(x+b.v[i]!+c.v[i]!)/3) as V);
  const avg=(a:P,b:P):P=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
  const clearance=(p:P)=>Math.hypot(p[0],p[2]/TUNIC_DEPTH)-tunicRadiusAt(p[1],female);
  const dist=(a:P,b:P)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  // All shared source edges use the same endpoint-only criterion. This
  // reduces T-junctions on curved boundaries; a centroid split does not
  // introduce a new vertex on a shared edge.
  const needsEdge=(a:Node,b:Node,m:Node)=>{
    const chord=avg(a.p,b.p);
    return dist(a.p,b.p)>.12 || dist(chord,m.p)>.0035 || clearance(chord)<.012;
  };
  const write=(a:Node)=>{
    positions.push(...a.p);rgb.push(a.v[3],a.v[4],a.v[5]);tex.push(a.v[6],a.v[7]);
  };
  const emit=(a:Node,b:Node,c:Node)=>{write(a);write(b);write(c);};
  const split=(a:Node,b:Node,c:Node,level:number):void=>{
    if(level>=10){emit(a,b,c);return;}
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
    const e1=needsEdge(a,b,ab),e2=needsEdge(b,c,bc),e3=needsEdge(c,a,ca);
    // Choose all flagged boundaries together so a triangle does not
    // unnecessarily subdivide its flat edges.
    if(e1&&e2&&e3){split(a,ab,ca,level+1);split(ab,b,bc,level+1);split(ca,bc,c,level+1);split(ab,bc,ca,level+1);return;}
    if(e1&&e2){split(a,ab,c,level+1);split(ab,b,bc,level+1);split(ab,bc,c,level+1);return;}
    if(e2&&e3){split(b,bc,a,level+1);split(bc,c,ca,level+1);split(bc,ca,a,level+1);return;}
    if(e3&&e1){split(c,ca,b,level+1);split(ca,a,ab,level+1);split(ca,ab,b,level+1);return;}
    if(e1){split(a,ab,c,level+1);split(ab,b,c,level+1);return;}
    if(e2){split(a,b,bc,level+1);split(a,bc,c,level+1);return;}
    if(e3){split(a,b,ca,level+1);split(ca,b,c,level+1);return;}
    const m=center(a,b,c),q:P=[(a.p[0]+b.p[0]+c.p[0])/3,(a.p[1]+b.p[1]+c.p[1])/3,(a.p[2]+b.p[2]+c.p[2])/3];
    if(dist(m.p,q)>.004||clearance(q)<.012){
      split(a,b,m,level+1);split(b,c,m,level+1);split(c,a,m,level+1);return;
    }
    emit(a,b,c);
  };
  for(let i=0;i<p.count;i+=3)split(node(get(i)),node(get(i+1)),node(get(i+2)),0);
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  out.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  out.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  out.computeVertexNormals();out.computeBoundingBox();out.computeBoundingSphere();
  if(src!==source)src.dispose();
  return out;
}

/** The costume mesh for this villager in the torso frame (origin at the hip pivot, shoulders at y = 0.5), or null when off / none. */
export function villagerCostume(n: NpcState, key: string, look: { female: boolean }): THREE.Mesh | null {
  if (!npcCostumeOn()) return null;
  const style = wardrobeFor(n, npcHash(key, 8));
  if (!style) return null;
  // attachNpcCostume wants a root with a 'gear-vest' child whose parent is the torso: borrow a throwaway one.
  const tmp = new THREE.Group();
  const torso = new THREE.Group();
  const vest = new THREE.Group();
  vest.name = 'gear-vest';
  torso.add(vest);
  tmp.add(torso);
  const mesh = attachNpcCostume(tmp, style, look.female ? 0.86 : 1);
  if (!mesh) return null;
  mesh.removeFromParent();
  costumeStats.made++;
  costumeStats.by[style] = (costumeStats.by[style] ?? 0) + 1;
  const original=mesh.geometry;
  mesh.geometry=fitLiveGeometry(original,look.female);
  original.dispose();
  return mesh;
}
