import { BUILDABLES, type BuildId, type BuildMat } from './data.ts';
import type { PlacedBuild } from './types.ts';
import { nearestBuildSocket, type BuildPose } from './build-sockets.ts';
import { blocksOverlap } from './build-volumes.ts';
import { structuralLoads } from './build-loads.ts';
import { maxHp, isPlayerBuilt } from './building.ts';

const STRUCTURAL = new Set<BuildId>(['foundation','wall','door','window','roof','stairs','gate']);
export type PreviewFailure='invalid'|'range'|'terrain'|'socket'|'overlap'|'unstable'|'overload';
export type PlacementPreview = {ok:true;pose:BuildPose;support:string|null;utilization:number}|{ok:false;reason:PreviewFailure;pose?:BuildPose;blocking?:string};

/** Read-only server-compatible preview for the proposed modular mode.
 * Legacy blocks remain obstacles; only explicitly selected modular pieces
 * contribute to the new structural graph. No inventory is mutated.
 */
export function previewModularPlacement(
  builds:readonly PlacedBuild[], modularIds:ReadonlySet<string>,
  wanted:BuildPose,id:BuildId,mat:BuildMat,owner:string,
  player:{x:number;y:number;z:number},
  terrainHeight:(x:number,z:number)=>number,waterLevel:number,
):PlacementPreview {
  if(!STRUCTURAL.has(id)||!owner||!['wood','stone','metal'].includes(mat)||
    ![wanted.x,wanted.y,wanted.z,wanted.rot,player.x,player.y,player.z,waterLevel].every(Number.isFinite))
    return {ok:false,reason:'invalid'};
  if(!BUILDABLES.some(b=>b.id===id))return {ok:false,reason:'invalid'};
  const modular=builds.filter(b=>modularIds.has(b.uid)&&isPlayerBuilt(b));
  const own=modular.filter(b=>b.owner===owner);
  const socket=nearestBuildSocket(own,id,wanted);
  let pose:BuildPose;
  if(socket)pose={x:socket.x,y:socket.y,z:socket.z,rot:socket.rot};
  else if(id==='foundation'){
    const x=Math.round(wanted.x/2)*2,z=Math.round(wanted.z/2)*2;
    pose={x,z,y:terrainHeight(x,z),rot:Math.round(wanted.rot/(Math.PI/2))*Math.PI/2};
  }else return {ok:false,reason:'socket'};
  if(Math.hypot(pose.x-player.x,pose.y-player.y,pose.z-player.z)>14)return {ok:false,reason:'range',pose};
  const h=terrainHeight(pose.x,pose.z);
  if(!Number.isFinite(h)||pose.y<h-.05||h<waterLevel+.5)return {ok:false,reason:'terrain',pose};
  const grounded=new Set(modular.filter(b=>b.id==='foundation'&&Math.abs(b.y-terrainHeight(b.x,b.z))<=.08).map(b=>b.uid));
  if(id==='foundation'){
    if(Math.abs(pose.y-h)>.08)return {ok:false,reason:'terrain',pose};
    const heights=[[-.8,-.8],[-.8,.8],[.8,-.8],[.8,.8]].map(([x,z])=>terrainHeight(pose.x+x!,pose.z+z!));
    if(heights.some(v=>!Number.isFinite(v)||Math.abs(v-h)>.25))return {ok:false,reason:'terrain',pose};
  }
  const candidate={...pose,id,mat,owner,hp:maxHp(mat),uid:'__modular_preview__'};
  if(builds.some(b=>b.uid===candidate.uid))return {ok:false,reason:'invalid'};
  for(const b of builds){
    if(blocksOverlap(b,candidate)){
      // Permit only adjacent modular roof overhangs on the same floor.
      const d=Math.hypot(b.x-pose.x,b.z-pose.z);
      const seam=id==='roof'&&b.id==='roof'&&b.owner===owner&&modularIds.has(b.uid)&&
        Math.abs(b.y-pose.y)<.001&&Math.abs(d-2)<.001&&
        (Math.abs(b.x-pose.x)<.001||Math.abs(b.z-pose.z)<.001);
      if(!seam)return {ok:false,reason:'overlap',pose,blocking:b.uid};
    }
  }
  if(id==='foundation')grounded.add(candidate.uid);
  const before=structuralLoads(modular,grounded);
  const after=structuralLoads([...modular,candidate],grounded);
  const result=after.get(candidate.uid);
  if(!result?.supported)return {ok:false,reason:'unstable',pose};
  for(const [uid,v] of after){
    const prev=before.get(uid);
    if(v.overloaded&&(!prev||v.utilization>prev.utilization+1e-6))return {ok:false,reason:'overload',pose,blocking:uid};
  }
  return {ok:true,pose,support:socket?.parent??null,utilization:result.utilization};
}
