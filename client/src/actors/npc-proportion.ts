import { npcHash } from './npc-style';
export type ResidentShape={scale:number;stride:number;pitch:number;roll:number;headPitch:number};
type ShapeInput={id?:string;role?:string;profession?:string;gender?:string};
export function residentShape(n:ShapeInput):ResidentShape {
  const child=n.role==='child'||n.profession==='child',elder=!child&&(n.role==='elder'||n.profession==='elder');
  const base=child?.62:elder?.92:1;
  const stride=child?3.6:2.8;
  // Preserve anonymous scenery extras and old partial callers.
  if(typeof n.id!=='string'||!n.id)return {scale:base,stride,pitch:0,roll:0,headPitch:0};
  const h=npcHash(n.id,31),p=npcHash(n.id,37),r=npcHash(n.id,41);
  const sex=child?0:n.gender==='f'?-.015:.015;
  const scale=base*(1+sex+(h-.5)*(child?.12:.14));
  // Taller bodies take slightly fewer steps at a given simulated speed.
  const cadence=stride*base/scale;
  const pitch=(p-.5)*(elder?.08:.06);
  return {scale,stride:cadence,pitch,roll:(r-.5)*.044,headPitch:-pitch*.6};
}
/** Keep contact-critical and authored activity poses completely unchanged. */
export function residentPostureAllowed(clip:string,blocked:boolean):boolean {
  return !blocked&&(clip==='idle'||clip==='walk');
}
