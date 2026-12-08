/** Deterministic cosmetic habitat planner. No simulation, collision, Three.js or random globals.
 * Caller supplies existing terrain/water/road/build masks; all sizes are metres.
 */
export const HABITATS={
 meadow:[['bunchgrass',6],['wildflower',3],['palmetto',1],['fern',1]],
 forest:[['fern',5],['palmetto',3],['sapling',2],['deadwood',1],['bunchgrass',1]],
 lake:[['sedge',5],['cattail',3],['reed',2],['wildflower',1]],
 ridge:[['bunchgrass',5],['scrub',4],['wildflower',2],['deadwood',1]],
 lighthouse:[['dunegrass',6],['scrub',3],['wildflower',1]],
};
export const LIMITS={low:180,medium:420,high:760,ultra:1000};
export const KINDS=['bunchgrass','wildflower','palmetto','fern','sapling','deadwood','sedge','cattail','reed','scrub','dunegrass','lilypad'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
export function habitatRandom(seed,x,z,salt=0){
 let h=(seed|0)^Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(salt|0,2246822519);
 h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
}
function choose(table,r){
 let sum=0;for(const [,w] of table)sum+=w;
 let n=r*sum;for(const [k,w] of table){n-=w;if(n<0)return k;}return table[table.length-1][0];
}
/** The grid is world-anchored: adjacent chunks produce matching samples. No per-camera PRNG. */
export function habitatPatch(input){
 const {seed=1,cx,cz,region='meadow',quality='medium',sample}=input;
 if(!Number.isFinite(cx)||!Number.isFinite(cz)||typeof sample!=='function')return [];
 const cap=LIMITS[quality]??LIMITS.medium,table=HABITATS[region]??HABITATS.meadow;
 const radius=clamp(input.radius??18,4,40),cell=1.25;
 const ix0=Math.floor((cx-radius)/cell),ix1=Math.floor((cx+radius)/cell);
 const iz0=Math.floor((cz-radius)/cell),iz1=Math.floor((cz+radius)/cell);
 const candidates=[];
 for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
  const density=.35+.65*habitatRandom(seed,Math.floor(ix/4),Math.floor(iz/4),91);
  for(let j=0;j<3;j++){
   const salt=j*11;
   if(habitatRandom(seed,ix,iz,salt+1)>density)continue;
   const x=(ix+habitatRandom(seed,ix,iz,salt+2))*cell,z=(iz+habitatRandom(seed,ix,iz,salt+3))*cell;
   const d=Math.hypot(x-cx,z-cz);if(d>radius)continue;
   const t=sample(x,z);if(!t||t.blocked||!Number.isFinite(t.y))continue;
   const slope=clamp(t.slope??0,0,10),depth=Number.isFinite(t.waterY)?t.waterY-t.y:-100;
   let kind;
   const r=habitatRandom(seed,ix,iz,salt+4);
   if(depth>.55)continue;
   if(depth>.12){if(region!=='lake'||depth>.5||r>.4)continue;kind='lilypad';}
   else if(depth>-.34&&depth<=.12){
    if(slope>.45)continue;
    kind=choose([['sedge',4],['cattail',2],['reed',3]],r);
   }else{if(slope>.72)continue;kind=choose(table,r);if(['sedge','cattail','reed'].includes(kind)&&depth<-.85)kind='bunchgrass';}
   const scale=.65+.70*habitatRandom(seed,ix,iz,salt+5);
   candidates.push({id:ix+':'+iz+':'+j,kind,x,y:kind==='lilypad'?t.waterY+.015:t.y,z,
    yaw:habitatRandom(seed,ix,iz,salt+6)*Math.PI*2,scale,variant:Math.floor(habitatRandom(seed,ix,iz,salt+7)*3),distance:d});
  }
 }
 // nearest-first, stable tie break, no moving seeds
 candidates.sort((a,b)=>a.distance-b.distance||(a.id<b.id?-1:a.id>b.id?1:0));
 return candidates.slice(0,cap);
}
