/** Offline object-local wear masks. UV contracts are explicit, never inferred from mesh.
 * All values visual-only. No new textures sampled at runtime; bake into existing maps.
 */
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
export const WEAR_PROFILES=Object.freeze({
 tool_grip:Object.freeze({material:'oak_longgrain',uv:'cylinder: U wraps, V heel 0 to head 1',strength:.72}),
 blade_edge:Object.freeze({material:'polished_steel',uv:'blade side: V=0 cutting edge; U heel to tip',strength:.64}),
 armor_plate:Object.freeze({material:'forged_iron',uv:'each plate rectangle, no wrapped edges',strength:.60}),
 leather_strap:Object.freeze({material:'vegetable_leather',uv:'strip: U across width, V along length',strength:.64}),
 saddle_seat:Object.freeze({material:'waxed_leather',uv:'seat: U across saddle, V front to back',strength:.72}),
 cloth_cuff:Object.freeze({material:'linen',uv:'cylinder: U wraps, V=0 cuff edge',strength:.58}),
 boot_fold:Object.freeze({material:'vegetable_leather',uv:'front vamp: U across foot, V toe to ankle',strength:.58})
});
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const bell=(x,c,w)=>Math.exp(-((x-c)**2)/(2*w*w));
const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
const srgb=x=>Math.round(255*clamp(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
const mix=(a,b,t)=>a+(b-a)*t;
export function wearMask(profile,u,v){
 if(!Object.hasOwn(WEAR_PROFILES,profile)||![u,v].every(Number.isFinite)||u<0||u>1||v<0||v>1)throw Error('invalid local wear UV');
 const wave=.86+.14*Math.cos(2*Math.PI*u*3+Math.sin(2*Math.PI*v*2));
 const edge=Math.min(u,1-u),rim=Math.min(edge,v,1-v);
 let polish=0,abrasion=0;
 switch(profile){
 case 'tool_grip':polish=bell(v,.28,.14)*wave;abrasion=.36*bell(v,.10,.05)*wave;break;
 case 'blade_edge':polish=(1-smooth(.012,.105,v))*(.72+.28*smooth(.05,.25,u));abrasion=.35*bell(v,.13,.035)*wave;break;
 case 'armor_plate':polish=.60*(1-smooth(.015,.085,rim))*wave;abrasion=.65*bell(v,.07,.028)*(.65+.35*bell(u,.5,.25));break;
 case 'leather_strap':polish=.58*bell(v,.53,.20);abrasion=(1-smooth(.025,.14,edge))*(.7+.3*wave);break;
 case 'saddle_seat':polish=bell(u,.5,.23)*bell(v,.53,.24);abrasion=.60*bell(v,.77,.06)*bell(u,.5,.30);break;
 case 'cloth_cuff':polish=.18*bell(v,.05,.055);abrasion=(1-smooth(.02,.17,v))*wave;break;
 case 'boot_fold':polish=.42*bell(u,.5,.26)*bell(v,.17,.12);abrasion=bell(u,.5,.25)*(.7*bell(v,.57,.035)+.44*bell(v,.68,.035));break;
 }
 return {polish:clamp(polish),abrasion:clamp(abrasion)};
}
export function applyLocalWear(base,profile,condition=1){
 const p=Object.hasOwn(WEAR_PROFILES,profile)?WEAR_PROFILES[profile]:null;
 if(!p||!Number.isFinite(condition)||condition<0||condition>1||!base||!Number.isInteger(base.size)||base.size<32||base.size>1024||(base.size&(base.size-1)))throw Error('invalid local wear request');
 const n=base.size;
 for(const k of ['albedo','normal','orm'])if(!(base[k] instanceof Uint8Array)||base[k].length!==n*n*4)throw Error('invalid channel '+k);
 const albedo=base.albedo.slice(),normal=base.normal.slice(),orm=base.orm.slice();
 const strength=p.strength*(1-condition);if(strength===0)return {size:n,albedo,normal,orm};
 const spec=SURFACES[p.material],metal=spec.family==='metal',textile=spec.family==='textile';
 const tint=spec.base.map(lin);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,{polish,abrasion}=wearMask(profile,(x+.5)/n,(y+.5)/n),q=polish*strength,a=abrasion*strength;
  // Polished grip and plate edges are smoother; scuffed cloth/skin becomes rougher.
  for(let k=0;k<3;k++){const color=lin(albedo[i+k]),clean=mix(color,tint[k],metal?q*.50:q*.18);
   const target=clean*(1+q*(metal?.07:.025)+a*(textile?.09:.045));
   albedo[i+k]=srgb(target);
  }
  orm[i+1]=Math.round(255*clamp(orm[i+1]/255-q*(metal?.17:.11)+a*.085));
  // Only metal surfaces can expose additional bare metal; dielectrics remain nonmetal.
  if(metal)orm[i+2]=Math.round(mix(orm[i+2],255,q*.50));
  // Retain original normal map and AO; no invented dents or extra runtime normal sampler.
 }
 return {size:n,albedo,normal,orm};
}
export function bakeObjectWear(profile,size=256,grade=2,seed=42,condition=1){
 const p=Object.hasOwn(WEAR_PROFILES,profile)?WEAR_PROFILES[profile]:null;if(!p)throw Error('unknown wear profile');
 return applyLocalWear(bakeMaterial(p.material,size,grade,seed,condition),profile,condition);
}
