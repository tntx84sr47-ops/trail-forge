// V10.18-ART synthetic heightfield and ground material, independent from WORLD.
const sat=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=sat(x);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
function hash(x,z,s){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
export function trailCenter(z){return .65*Math.sin(z*.23);}
export function trailMask(x,z){return 1-sm((Math.abs(x-trailCenter(z))-.75)/1.05);}
export function forestHeight(x,z){
 // Analytic continuous slope; H(0,0)=0. Global gradient bound < 0.85.
 return .32*Math.sin(x*.42)*Math.cos(z*.28)+.26*Math.sin(z*.37)+.13*Math.sin(x*1.1+z*.42)+.09*Math.sin(x*.55-z*1.2);
}
export function terrainNormal(x,z){const e=.012,dx=(forestHeight(x+e,z)-forestHeight(x-e,z))/(2*e),dz=(forestHeight(x,z+e)-forestHeight(x,z-e))/(2*e),l=Math.hypot(dx,1,dz);return [-dx/l,1/l,-dz/l];}
// Conservative marching based on the global Lipschitz bound; finite horizon/iteration cap.
export function forestRay(origin,dir,limit=75){
 if(!Array.isArray(origin)||origin.length!==3||!Array.isArray(dir)||dir.length!==3||![...origin,...dir,limit].every(Number.isFinite)||limit<=0||Math.hypot(...dir)<1e-9)throw Error("invalid ray");
 const speed=Math.abs(dir[1])+.85*Math.hypot(dir[0],dir[2]),at=t=>origin.map((v,k)=>v+t*dir[k]);let t=0;
 for(let i=0;i<220;i++){
  const p=at(t),gap=p[1]-forestHeight(p[0],p[2]);
  if(gap<=.001)return {t,p,gap,steps:i+1};
  const next=t+gap/speed;
  if(next>limit)return null;
  t=next;
 }
 return null;
}
export function forestFloor(x,z,seed=42,footprint=.02){
 const trail=trailMask(x,z),shade=sm((Math.abs(x-trailCenter(z))-1)/2.7),moisture=sm(.48+.27*Math.sin(z*.32+x*.2)+.22*Math.cos(x*.65));
 const broad=.5+.25*Math.sin(x*2.8+Math.cos(z*3.1))+.25*Math.sin(z*2.4+x*1.4),base=[.105+.037*broad,.083+.035*broad,.047+.025*broad];
 let leaf=0,color=[.20,.105,.035];const cell=.16,ix=Math.floor(x/cell),iz=Math.floor(z/cell);
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const a=ix+i,b=iz+j,cx=(a+.15+.7*hash(a,b,seed+1))*cell,cz=(b+.15+.7*hash(a,b,seed+2))*cell,prob=.75*(1-trailMask(cx,cz));
  if(hash(a,b,seed+3)>prob)continue;
  const theta=hash(a,b,seed+4)*Math.PI*2,co=Math.cos(theta),si=Math.sin(theta),u=(x-cx)*co+(z-cz)*si,v=-(x-cx)*si+(z-cz)*co,len=.054+.048*hash(a,b,seed+5),w=.023+.018*hash(a,b,seed+6),d=Math.hypot(u/len,v/w),aa=Math.min(.85,Math.max(.07,footprint/w*.55)),m=1-sm((d-1+aa)/(2*aa));
  if(m>leaf){leaf=m;const age=hash(a,b,seed+7),vein=Math.exp(-Math.abs(v)*200)*.045;color=[.18+.16*age+vein,.076+.10*age+vein*.65,.028+.033*age];}
 }
 leaf*=1-trail;const moss=(1-trail)*shade*moisture*sm((broad-.36)/.5)*.72;
 const fade=1-sm((footprint-.065)/.19);
 const c=base.map((v,k)=>mix(v,color[k],leaf*fade)).map((v,k)=>mix(v,[.065,.135,.035][k],moss)).map((v,k)=>mix(v,[.235,.173,.098][k]*(.87+.22*broad),trail));
 return {base:c,trail,leaf:leaf*fade,moss,moisture};
}
export function forestReliefMetrics(seed=42){
 let min=Infinity,max=-Infinity,maxSlope=0,leaves=0,moss=0,trailViolations=0;
 for(let iz=0;iz<=128;iz++)for(let ix=0;ix<=80;ix++){
  const x=(ix-40)*.25,z=iz*.25,y=forestHeight(x,z),n=terrainNormal(x,z),f=forestFloor(x,z,seed);
  min=Math.min(min,y);max=Math.max(max,y);maxSlope=Math.max(maxSlope,Math.acos(n[1])*180/Math.PI);if(f.leaf>.5)leaves++;if(f.moss>.25)moss++;if(f.trail===1&&(f.leaf!==0||f.moss!==0))trailViolations++;
 }
 return {min,max,range:max-min,maxSlope,leaves,moss,trailViolations,samples:81*129};
}
