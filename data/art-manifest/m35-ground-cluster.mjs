// V10.2: reusable regional clusters assembled from metric V10 meshes.
// All child meshes share one material; instances are deterministic, not terrain-aware.
import {groundDetailMesh} from "./m35-ground-detail-mesh.mjs";
export const CLUSTER_KINDS=Object.freeze(["root_fan","leaf_litter","pine_litter","stone_group","driftwood"]);
const recipes={
 root_fan:[["root",0,0,0,1],["root",-.11,.07,.75,.72],["root",.08,-.09,-.85,.64],["twig",.17,.11,1.9,.8]],
 leaf_litter:[["leaf",0,0,.2,1.25],["leaf",.09,.035,2.1,1.1],["leaf",-.08,.06,-1.2,.8],["leaf",.045,-.08,.9,1.1],["leaf",-.05,-.06,2.9,.9],["twig",.08,.09,1.1,.8]],
 pine_litter:[["needle",0,0,.2,1.2],["needle",.05,.04,1.1,1.1],["needle",-.05,.03,2.4,1.3],["needle",.01,-.06,3.3,1],["needle",-.07,-.05,4.4,1.2],["twig",.02,.07,1.7,.7]],
 stone_group:[["stone",0,0,.1,1.35],["stone",.13,.03,1.8,.7],["stone",-.09,.08,.8,.55],["stone",.02,-.10,2.3,.45]],
 driftwood:[["twig",0,0,.3,1.5],["twig",.12,.04,1.2,.8],["twig",-.11,-.03,-.8,.85],["stone",.08,-.09,.1,.5]]
};
export function groundCluster(kind,seed=42,lod=0){
 if(!CLUSTER_KINDS.includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid cluster");
 const positions=[],indices=[],colors=[],parts=[];
 let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const recipe=recipes[kind];
 for(let i=0;i<recipe.length;i++){
  const [type,x,z,yaw,scale]=recipe[i],angle=yaw+(random()-.5)*.38,s=scale*(.85+.3*random()),meshSeed=seed+i*17;
  const dx=x+(random()-.5)*.025,dz=z+(random()-.5)*.025;
  if(lod&&i>=Math.ceil(recipe.length/2))continue;
  const m=groundDetailMesh(type,meshSeed,lod),base=positions.length/3,c=Math.cos(angle),sn=Math.sin(angle);
  for(let k=0;k<m.positions.length;k+=3){const [a,b,d]=m.positions.slice(k,k+3);positions.push(dx+s*(a*c-d*sn),s*b,dz+s*(a*sn+d*c));}
  colors.push(...m.colors);indices.push(...m.indices.map(v=>v+base));parts.push({type,startVertex:base,vertexCount:m.positions.length/3,indexCount:m.indices.length});
 }
 return {kind,lod,positions,indices,colors,parts,doubleSided:true};
}
