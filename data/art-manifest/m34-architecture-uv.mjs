/** Offline metric face UV contract for architecture review.
 * All inputs in local metres. No runtime or geometry mutation.
 * Project a semantic face only; callers must split end/side faces at material boundaries.
 */
import {SURFACES} from './m34-portable-pbr.mjs';
import {ARCH_TILES} from './m34-architecture-tiles.mjs';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=a=>{const l=Math.hypot(...a);if(!Number.isFinite(l)||l<1e-9)throw Error('degenerate axis');return a.map(v=>v/l);};
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
function tangent(n,axis){return norm(sub(axis,n.map(v=>v*dot(n,axis))));}
export function architectureFaceBasis(role,normal,{grain=[0,1,0],origin=[0,0,0]}={}){
 if(![normal,grain,origin].every(vec))throw Error('invalid face vectors');
 const N=norm(normal);let V,material,meters,offset=[0,0];
 if(role==='beam'){
  const G=norm(grain),a=Math.abs(dot(N,G));
  if(a>.999){material='oak_endgrain';meters=SURFACES[material].meters;offset=[.43,.56];const axis=Math.abs(N[1])<.8?[0,1,0]:[0,0,1];V=tangent(N,axis);}
  else if(a<.001){material='oak_longgrain';meters=SURFACES[material].meters;V=tangent(N,G);}
  else throw Error('oblique beam face requires authored grain projection');
 }else if(role==='roof'){
  if(N[1]<.05||N[1]>.999)throw Error('not an upward sloped roof face');
  material='slate_shingles';meters=ARCH_TILES[material].meters;V=tangent(N,[0,-1,0]);
 }else if(role==='wall'||role==='boards'){
  if(role==='wall'&&Math.abs(N[1])>.001)throw Error('wall must be vertical');
  material=role==='wall'?'limestone_courses':'oak_boards';meters=ARCH_TILES[material].meters;V=tangent(N,role==='wall'?[0,1,0]:norm(grain));
 }else throw Error('unknown semantic face');
 const U=norm(cross(V,N));
 return {role,material,meters,origin:origin.slice(),offset,N,U,V};
}
export function projectArchitectureFace(positions,basis){
 if(!Array.isArray(positions)||positions.length<3||!positions.every(vec))throw Error('invalid face positions');
 const {N,U,V,origin,offset,meters}=basis,uv=[];
 const plane=dot(sub(positions[0],origin),N);
 for(const p of positions){const d=sub(p,origin);if(Math.abs(dot(d,N)-plane)>1e-5)throw Error('nonplanar face');uv.push([dot(d,U)/meters+offset[0],dot(d,V)/meters+offset[1]]);}
 return uv;
}
