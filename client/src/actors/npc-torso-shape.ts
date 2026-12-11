import * as THREE from 'three';
import { npcHash } from './npc-style';
import { villagerTunicProfile } from './npc-costume-fit';
export type TorsoShape={chest:number;waist:number;hem:number};
export function residentTorsoShape(id: string|undefined,child:boolean):TorsoShape {
  if(!id)return {chest:1,waist:1,hem:1};
  const v=child?.5:1;
  return {chest:1+(npcHash(id,61)-.5)*.14*v,waist:1+(npcHash(id,67)-.5)*.22*v,hem:1+(npcHash(id,71)-.5)*.12*v};
}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Local torso y, zero at the 0.9m hip pivot. Keep neck and shoulder
 * attachments fixed; the tunic, belt, costume and gear share this map. */
export function torsoFactor(y:number,s:TorsoShape):number {
  if(y<=-.26)return s.hem;
  if(y<.06)return lerp(s.hem,s.waist,(y+.26)/.32);
  if(y<.32)return lerp(s.waist,s.chest,(y-.06)/.26);
  if(y<.48)return lerp(s.chest,1,(y-.32)/.16);
  return 1;
}
export function shapedTunicProfile(female:boolean,s:TorsoShape):[number,number][] {
  return villagerTunicProfile(female).map(([r,y])=>[r*torsoFactor(y-.9,s),y]);
}
/** Exact radial bound of the piecewise-linear lathe profile after shaping. */
export function shapedTunicRadius(y:number,female:boolean,s:TorsoShape):number {
  const p=shapedTunicProfile(female,s);let r=0;
  for(let i=1;i<p.length;i++){
    const [a,lo]=p[i-1]!,[b,hi]=p[i]!;
    if(y+.9<lo||y+.9>hi)continue;
    r=Math.max(r,lo===hi?Math.max(a,b):lerp(a,b,(y+.9-lo)/(hi-lo)));
  }
  return r;
}
/** Bake a torso-local radial morph into each owned mesh, leaving joint and
 * mesh transforms intact. No added draw, material, or per-frame vertex work. */
export function shapeTorsoMesh(mesh:THREE.Mesh,s:TorsoShape):void {
  mesh.updateMatrix();
  const inv=new THREE.Matrix4().copy(mesh.matrix).invert(),v=new THREE.Vector3();
  const p=mesh.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrix);
    const k=torsoFactor(v.y,s);v.x*=k;v.z*=k;
    v.applyMatrix4(inv);p.setXYZ(i,v.x,v.y,v.z);
  }
  p.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
}
