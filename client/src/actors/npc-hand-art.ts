import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The palm keeps the old exact support ellipsoid; fingers extend below its
 * center, so the existing vertical bowl support marker is not moved.
 * Hand coordinates are unscaled elbow-local metres, wrist toward +y. */
export const NPC_PALM_RADII=[.0416,.0572,.0494] as const;
type Digit={x:number;y:number;z:number;length:number;radius:number;curl:number};
export const NPC_DIGITS:readonly Digit[]=[
  {x:-.026,y:-.035,z:.010,length:.046,radius:.009,curl:.44},
  {x:-.008,y:-.042,z:.010,length:.054,radius:.0095,curl:.48},
  {x:.011,y:-.041,z:.008,length:.050,radius:.009,curl:.52},
  {x:.028,y:-.032,z:.004,length:.038,radius:.0075,curl:.60},
  {x:-.039,y:-.003,z:.012,length:.039,radius:.012,curl:.72},
];
/** Smooth curved closed digit with tapered tip and a modest resting curl.
 * No extra joint or individual material. */
function digitGeometry(d:Digit,side:-1|1):THREE.BufferGeometry{
  const points:THREE.Vector3[]=[];
  for(let i=0;i<=5;i++){
    const t=i/5,a=t*d.curl;
    points.push(new THREE.Vector3(side*(d.x+(d.x===-.039?-.012*t:0)),d.y-d.length*Math.sin(a)/d.curl,d.z+d.length*(1-Math.cos(a))/d.curl));
  }
  const path=new THREE.CatmullRomCurve3(points);
  const g=new THREE.TubeGeometry(path,6,d.radius,8,false);
  const p=g.getAttribute('position');
  for(let i=0;i<=6;i++){
    const t=i/6,center=path.getPointAt(t);
    if(i===0)center.multiplyScalar(.76);
    const k=i===0||i===6?0:1-.30*t;
    for(let j=0;j<=8;j++){
      const idx=i*9+j;
      p.setXYZ(idx,center.x+(p.getX(idx)-center.x)*k,center.y+(p.getY(idx)-center.y)*k,center.z+(p.getZ(idx)-center.z)*k);
    }
  }
  g.computeVertexNormals();
  return g;
}
export function npcHandGeometry(side:-1|1):THREE.BufferGeometry{
  const palm=new THREE.SphereGeometry(.052,9,7);
  palm.scale(.8,1.1,.95);
  const pieces=[palm,...NPC_DIGITS.map(d=>digitGeometry(d,side))];
  const geo=mergeGeometries(pieces,false);
  for(const p of pieces)p.dispose();
  if(!geo)throw Error('NPC hand attribute mismatch');
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
