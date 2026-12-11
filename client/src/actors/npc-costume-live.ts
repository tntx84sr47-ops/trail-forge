import * as THREE from 'three';
import type { NpcState } from '@shared/index.ts';
import { attachNpcCostume } from '../render/gfx/npc-profession-costume';
import type { NpcWardrobe } from '../render/gfx/npc-art-recipes';
import { npcHash } from './npc-style';
import { fitVillagerCostume } from './npc-costume-fit';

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
 * and UV, with a fixed edge budget. Only the live NPC adapter is affected. */
function fitLiveGeometry(source: THREE.BufferGeometry, female: boolean): THREE.BufferGeometry {
  const src=source.index?source.toNonIndexed():source;
  const p=src.getAttribute('position'), colors=src.getAttribute('color'), uv=src.getAttribute('uv');
  type V=[number,number,number,number,number,number,number,number];
  const get=(i:number):V=>[p.getX(i),p.getY(i),p.getZ(i),colors.getX(i),colors.getY(i),colors.getZ(i),uv?.getX(i)??0,uv?.getY(i)??0];
  const positions:number[]=[],rgb:number[]=[],tex:number[]=[];
  const edge=(a:V,b:V)=>((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2);
  const midpoint=(a:V,b:V):V=>a.map((x,i)=>(x+b[i]!)*.5) as V;
  const write=(v:V)=>{
    positions.push(...fitVillagerCostume(v[0],v[1],v[2],female));
    rgb.push(v[3],v[4],v[5]);tex.push(v[6],v[7]);
  };
  const split=(a:V,b:V,c:V,level:number):void=>{
    const ab=edge(a,b),bc=edge(b,c),ca=edge(c,a),max=Math.max(ab,bc,ca);
    if(max<=.035**2||level>=9){write(a);write(b);write(c);return;}
    if(max===ab){const m=midpoint(a,b);split(a,m,c,level+1);split(m,b,c,level+1);}
    else if(max===bc){const m=midpoint(b,c);split(a,b,m,level+1);split(a,m,c,level+1);}
    else {const m=midpoint(c,a);split(a,b,m,level+1);split(m,b,c,level+1);}
  };
  for(let i=0;i<p.count;i+=3)split(get(i),get(i+1),get(i+2),0);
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
