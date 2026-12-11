import { npcHash } from './npc-style';
export type ResidentShape={scale:number;width:number;depth:number;stride:number;pitch:number;roll:number;headPitch:number};
type ShapeInput={id?:string;role?:string;profession?:string;gender?:string;palette?:number};
export function residentShape(n:ShapeInput):ResidentShape {
  const child=n.role==='child'||n.profession==='child',elder=!child&&(n.role==='elder'||n.profession==='elder');
  const base=child?.62:elder?.92:1;
  const stride=child?3.6:2.8;
  // Preserve anonymous scenery extras and old partial callers.
  if(typeof n.id!=='string'||!n.id)return {scale:base,width:1,depth:1,stride,pitch:0,roll:0,headPitch:0};
  const h=npcHash(n.id,31),p=npcHash(n.id,37),r=npcHash(n.id,41);
  const sex=child?0:n.gender==='f'?-.015:.015;
  const scale=base*(1+sex+(h-.5)*(child?.12:.14));
  // Taller bodies take slightly fewer steps at a given simulated speed.
  const cadence=stride*base/scale;
  const pitch=(p-.5)*(elder?.08:.06);
  // Independent transverse and sagittal silhouettes; age and height stay
  // separate. Modest bounds protect the existing authored joint poses.
  const width=1+(npcHash(n.id,47)-.5)*(child?.12:.24);
  const depth=1+(npcHash(n.id,53)-.5)*(child?.12:.20);
  return {scale,width,depth,stride:cadence,pitch,roll:(r-.5)*.044,headPitch:-pitch*.6};
}
/** Keep contact-critical and authored activity poses completely unchanged. */
export function residentPostureAllowed(clip:string,blocked:boolean):boolean {
  return !blocked&&(clip==='idle'||clip==='walk');
}

/** Rest-model inputs that cannot be refreshed by mutating one scale vector.
 * Deliberately exclude tasks: daily work must not rebuild a rig every tick. */
export function residentVisualIdentity(n:ShapeInput):string {
  return JSON.stringify([n.id??'',n.role??'',n.profession??'',n.gender??'',n.palette??0]);
}
