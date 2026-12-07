import { BUILDABLES, type BuildId } from './data.ts';
import type { BuildPose } from './build-sockets.ts';

export interface BlockVolume extends BuildPose { id:BuildId }
const dimensions=new Map(BUILDABLES.map(b=>[b.id,b.size]));
const EPS=.0001;
const axes=(r:number)=>[[Math.cos(r),-Math.sin(r)],[Math.sin(r),Math.cos(r)]] as const;

/** Placement volumes use bottom Y, matching PlacedBuild and the near renderer.
 * SAT for rotated XZ rectangles and a separate vertical interval. Exact touching
 * is allowed; .1m roof overhang and corner joints require an explicit socket rule.
 * Conservative full envelopes for open doors, windows and stairs.
 */
export function blocksOverlap(a:BlockVolume,b:BlockVolume):boolean{
  const ad=dimensions.get(a.id),bd=dimensions.get(b.id);
  if(!ad||!bd||![a.x,a.y,a.z,a.rot,b.x,b.y,b.z,b.rot].every(Number.isFinite))return true;
  if(Math.min(a.y+ad[1],b.y+bd[1])-Math.max(a.y,b.y)<=EPS)return false;
  const A=axes(a.rot),B=axes(b.rot);
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const axis of [...A,...B]){
    const dot=(v:readonly [number,number])=>Math.abs(v[0]*axis[0]+v[1]*axis[1]);
    const ra=ad[0]/2*dot(A[0])+ad[2]/2*dot(A[1]);
    const rb=bd[0]/2*dot(B[0])+bd[2]/2*dot(B[1]);
    if(ra+rb-Math.abs(dx*axis[0]+dz*axis[1])<=EPS)return false;
  }
  return true;
}
export function overlappingBlocks<T extends BlockVolume & {uid:string}>(blocks:readonly T[],candidate:BlockVolume,ignoreUid?:string):T[]{
  return blocks.filter(b=>b.uid!==ignoreUid&&blocksOverlap(b,candidate));
}
