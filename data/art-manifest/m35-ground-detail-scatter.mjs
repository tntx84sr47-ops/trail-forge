// M3.5 V10 offline scatter study, stable world-meter cells and nested LOD.
// Production terrain height, exclusion masks and chunk streaming belong to WORLD.
export const DETAIL_PROFILES=Object.freeze({
 hammock:Object.freeze([.19,.10,.16,.45,.10]),
 pine_flatwoods:Object.freeze([.12,.035,.12,.13,.595]),
 wetland_margin:Object.freeze([.13,.34,.18,.31,.04]),
 limestone_ridge:Object.freeze([.70,.035,.10,.13,.035]),
 coastal_dune:Object.freeze([.58,0,.15,.23,.04])
});
export const DETAIL_KINDS=Object.freeze(["stone","root","twig","leaf","needle"]);
export const DETAIL_CELL=.45;
function hash(i,j,seed,k){let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul((seed|0)+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
export function scatterGroundDetails({profile,minX,minZ,maxX,maxZ,seed=42,density=.8,lod=0}){
 if(!Object.hasOwn(DETAIL_PROFILES,profile)||![minX,minZ,maxX,maxZ].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e7)||maxX<=minX||maxZ<=minZ||maxX-minX>64||maxZ-minZ>64||!Number.isSafeInteger(seed)||!Number.isFinite(density)||density<0||density>1||![0,1,2].includes(lod))throw Error("invalid scatter study");
 const p=DETAIL_PROFILES[profile],out=[],rate=[1,.55,.22][lod];
 for(let j=Math.floor(minZ/DETAIL_CELL);j<Math.ceil(maxZ/DETAIL_CELL);j++)for(let i=Math.floor(minX/DETAIL_CELL);i<Math.ceil(maxX/DETAIL_CELL);i++){
  const x=(i+.15+.7*hash(i,j,seed,2))*DETAIL_CELL,z=(j+.15+.7*hash(i,j,seed,3))*DETAIL_CELL;
  if(x<minX||x>=maxX||z<minZ||z>=maxZ||hash(i,j,seed,4)>=density*rate)continue;
  let roll=hash(i,j,seed,5),k=0;while(k<4&&roll>=p[k])roll-=p[k++];
  const scale=.7+.6*hash(i,j,seed,6);
  out.push({id:i+":"+j,kind:DETAIL_KINDS[k],x,z,scale,yaw:2*Math.PI*hash(i,j,seed,7),meshSeed:Math.floor(hash(i,j,seed,8)*4)+42,lod:lod?1:0});
 }
 return out;
}
