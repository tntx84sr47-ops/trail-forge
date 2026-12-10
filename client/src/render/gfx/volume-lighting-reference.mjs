/** M3.7 volume reference: metres, linear RGB, single scattering. Not an engine shader.
 * Renderer supplies real occlusion, depth, and aperture transforms. No gameplay changes. */
const finite=(x,d=0)=>Number.isFinite(x)?x:d;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,finite(x,a)));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const norm=a=>{const n=Math.hypot(...a);return n>1e-9&&Number.isFinite(n)?a.map(x=>x/n):null;};
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
export const volumeProfiles=Object.freeze({
 low:{steps:0,maxDistance:0,scale:0},medium:{steps:0,maxDistance:0,scale:0},
 high:{steps:12,maxDistance:32,scale:.5},ultra:{steps:24,maxDistance:64,scale:.5},
 experimental:{steps:40,maxDistance:80,scale:.5}
});
/** Point receives sun only if the ray toward it crosses a verified rectangular opening.
 * normal points INTO room, axes are orthonormal, halfWidth/halfHeight in metres.
 * Other opaque blockers still require a renderer visibility query. */
export function portalVisibility(point,towardSun,portal){
 if(!portal||portal.verified!==true||!vec(point)||!vec(towardSun)||!vec(portal.center)||!vec(portal.normal)||!vec(portal.u)||!vec(portal.v))return 0;
 const d=norm(towardSun),n=norm(portal.normal),u=norm(portal.u),v=norm(portal.v);
 if(!d||!n||!u||!v||Math.abs(dot(n,u))>1e-5||Math.abs(dot(n,v))>1e-5||Math.abs(dot(u,v))>1e-5)return 0;
 if(!(portal.halfWidth>0&&portal.halfHeight>0&&Number.isFinite(portal.halfWidth)&&Number.isFinite(portal.halfHeight)))return 0;
 const rel=sub(point,portal.center),side=dot(rel,n),den=dot(d,n);
 if(side<0||den>=-1e-7)return 0;
 const t=-side/den,hit=rel.map((x,i)=>x+t*d[i]);
 if(Math.abs(dot(hit,u))>portal.halfWidth||Math.abs(dot(hit,v))>portal.halfHeight)return 0;
 return clamp(portal.transmission??1);
}
/** HG phase normalized relative to isotropic; clamp peak for art preview only. */
export function phaseGain(cosTheta,g=.35){
 g=clamp(g,-.65,.65);const c=clamp(cosTheta,-1,1);
 return Math.min(4,(1-g*g)/Math.pow(1+g*g-2*g*c,1.5));
}
export function mediumDensity(y,{baseDensity=.018,baseY=0,heightFalloff=.10}={}){
 return clamp(baseDensity,0,.25)*Math.exp(-clamp(heightFalloff,0,2)*Math.max(0,finite(y)-finite(baseY)));
}
/** Camera-to-opaque-depth integration. No fake rays behind surfaces.
 * sample(point) -> {extinction,albedo,visibility,light}; unknown visibility = zero.
 * Integral over each cell is exact for a constant source and extinction. */
export function integrateVolume({origin,direction,depth,tier='high',sample,cosTheta=0,g=.35,experimentalVerified=false,sampleOffset=.5}){
 const p=volumeProfiles[tier]??volumeProfiles.low,d=vec(direction)?norm(direction):null;
 if(!p.steps||!d||!vec(origin)||typeof sample!=='function'||!Number.isFinite(depth)||depth<=0||(tier==='experimental'&&!experimentalVerified))return {transmission:1,radiance:[0,0,0],samples:0};
 const length=Math.min(depth,p.maxDistance),ds=length/p.steps,phase=phaseGain(cosTheta,g);
 let T=1,samples=0;const radiance=[0,0,0];
 for(let i=0;i<p.steps;i++){
  const point=origin.map((x,k)=>x+d[k]*(i+clamp(sampleOffset,.001,.999))*ds),m=sample(point)??{},sigma=clamp(m.extinction,0,.25);
  const weight=-Math.expm1(-sigma*ds),visibility=clamp(m.visibility),albedo=clamp(m.albedo,0,.95);
  const light=vec(m.light)?m.light:[0,0,0];
  for(let k=0;k<3;k++)radiance[k]+=T*weight*visibility*albedo*phase*clamp(light[k],0,4);
  T*=1-weight;samples++;
  if(T<.001)break;
 }
 return {transmission:T,radiance,samples};
}
export function compositeVolume(surface,volume){
 return surface.map((x,i)=>Math.max(0,finite(x))*clamp(volume.transmission)+Math.max(0,finite(volume.radiance[i])));
}
