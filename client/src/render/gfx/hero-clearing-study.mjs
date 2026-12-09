/** Deterministic, bounded lab clearing. A flat trail preserves the existing
 * ground-plane animation contract. This is not the streamed production world. */
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function trailOffset(z){return .52*Math.sin(z*.23)+.24*Math.sin(z*.61);}
export function trailMask(x,z){const t=clamp((Math.abs(x-trailOffset(z))-.85)/.65);return t*t*(3-2*t);}
function hash(x,z,seed){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(seed|0,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
export function clearingLayout(seed=37){
 const grass=[],shrubs=[],trees=[],stones=[];
 for(let ix=-22;ix<=22;ix++)for(let iz=-22;iz<=22;iz++){
  const x=(ix+hash(ix,iz,seed))*.36,z=(iz+hash(ix,iz,seed+1))*.36;
  const m=trailMask(x,z);if(m<.72||Math.hypot(x,z)>8||hash(ix,iz,seed+2)>.66*m)continue;
  grass.push([x,z,.18+.27*hash(ix,iz,seed+3),hash(ix,iz,seed+4)*Math.PI*2,hash(ix,iz,seed+5)]);
 }
 for(let i=0;i<48;i++){
  const a=(i+hash(i,7,seed))*(Math.PI*2/48),r=5.2+2.2*hash(i,9,seed);
  shrubs.push([r*Math.cos(a),r*Math.sin(a),.38+.52*hash(i,2,seed),hash(i,3,seed)*Math.PI*2]);
 }
 for(let i=0;i<18;i++){
  const a=(i+.6*hash(i,3,seed))*Math.PI*2/18,r=7.5+3*hash(i,4,seed);
  trees.push([r*Math.cos(a),r*Math.sin(a),3.7+2.4*hash(i,5,seed),.14+.09*hash(i,6,seed)]);
 }
 for(let i=0;i<36;i++){
  const z=-6+12*hash(i,7,seed),x=trailOffset(z)+(hash(i,8,seed)<.5?-1:1)*(1.1+4.7*hash(i,9,seed));
  stones.push([x,z,.08+.19*hash(i,10,seed),hash(i,11,seed)*Math.PI*2]);
 }
 return {grass,shrubs,trees,stones};
}
export function clearingGroundColor(x,z){
 const m=trailMask(x,z),n=.5+.25*Math.sin(x*2.7+z*1.9)+.25*Math.cos(x*4.1-z*2.4);
 const dirt=[.38,.29,.19],meadow=[.21,.31,.115];
 return dirt.map((c,i)=>clamp((c+(meadow[i]-c)*m)*(.87+.23*n)));
}
export function clearingCell(x,z){return [Math.round(x/8)*8,Math.round(z/8)*8];}
