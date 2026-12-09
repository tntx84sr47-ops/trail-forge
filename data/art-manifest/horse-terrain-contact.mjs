// M3.3 slope-contact reference pilot; no engine or authoritative state dependencies.
function terrainModule(){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a)),inv=q=>[-q[0],-q[1],-q[2],q[3]],up=[0,1,0],down=[0,-1,0];
 const valid=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
 function qm(a,b){return [...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];}
 const rot=(q,v)=>qm(qm(q,[...v,0]),inv(q)).slice(0,3);
 function fromTo(a,b){a=unit(a);b=unit(b);const d=dot(a,b);if(d<-.999999999)return [...unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:up)),0];return unit([...cross(a,b),1+d]);}
 function create(doc){
  const map=new Map(doc.nodes.map(n=>[n.name,n]));const get=n=>{const t=map.get(n)?.translation;if(!valid(t))throw Error('missing joint '+n);return t;};
  const legs=['FL','FR','HL','HR'].map(id=>{const hip=get('hip.'+id),upper=get('knee.'+id),lower=get('ankle.'+id);if(Math.abs(upper[0])+Math.abs(upper[2])+Math.abs(lower[0])+Math.abs(lower[2])>1e-9||upper[1]>=0||lower[1]>=0)throw Error('unsupported rest skeleton');return {id,hip,u:-upper[1],l:-lower[1],sole:[.0237,-(hip[1]+upper[1]+lower[1]),0]};});
  // Yaw-aligned horse space, horizontal root translation removed. The caller
  // supplies sole centres and normals from terrain/locked contacts. No game authority.
  function solve(feet,preferredY,{maxCorrection=.28,minBendMargin=.004,maxSlopeDeg=32}={}){
   if(!Number.isFinite(preferredY)||!Number.isFinite(maxCorrection)||maxCorrection<0||!Number.isFinite(minBendMargin)||minBendMargin<=0||!Number.isFinite(maxSlopeDeg)||maxSlopeDeg<0||maxSlopeDeg>=89)throw Error('invalid solver limits');
   let lo=preferredY-maxCorrection,hi=preferredY+maxCorrection;const targets=[];
   for(const leg of legs){const f=feet?.[leg.id];if(!f||!valid(f.center)||!valid(f.normal)||len(f.normal)<1e-8)return {ok:false,reason:'missing/invalid target',leg:leg.id};const n=unit(f.normal);if(n[1]<Math.cos(maxSlopeDeg*Math.PI/180)-1e-10)return {ok:false,reason:'slope limit',leg:leg.id};
    const footQ=fromTo(up,n),ankle=sub(f.center,rot(footQ,leg.sole)),d=sub(ankle,leg.hip),reach=leg.u+leg.l-minBendMargin,rr=reach*reach-d[0]*d[0]-d[2]*d[2];
    if(reach<=0||rr<0)return {ok:false,reason:'horizontal reach',leg:leg.id};lo=Math.max(lo,d[1]+.02);hi=Math.min(hi,d[1]+Math.sqrt(rr));targets.push({leg,f,footQ,ankle,n});
   }
   if(lo>hi)return {ok:false,reason:'no common root height'};
   const rootY=Math.min(hi,Math.max(lo,preferredY)),rotations={},contacts={};
   for(const {leg,f,footQ,ankle,n} of targets){const hip=add(leg.hip,[0,rootY,0]),delta=sub(ankle,hip),distance=len(delta);
    if(distance<Math.abs(leg.u-leg.l)+minBendMargin)return {ok:false,reason:'folded limb',leg:leg.id};
    const axis=unit(delta),pole=[leg.id[0]==='F'?1:-1,0,0],perp=sub(pole,mul(axis,dot(pole,axis)));if(len(perp)<1e-7)return {ok:false,reason:'degenerate knee pole',leg:leg.id};
    const along=(leg.u**2-leg.l**2+distance**2)/(2*distance),height=Math.sqrt(Math.max(0,leg.u**2-along**2)),knee=add(hip,add(mul(axis,along),mul(unit(perp),height)));
    const hipQ=fromTo(down,sub(knee,hip)),lowerGlobalQ=fromTo(down,sub(ankle,knee)),kneeQ=qm(inv(hipQ),lowerGlobalQ),ankleQ=qm(inv(lowerGlobalQ),footQ);
    rotations['hip.'+leg.id]=hipQ;rotations['knee.'+leg.id]=kneeQ;rotations['ankle.'+leg.id]=ankleQ;
    const k=add(hip,rot(hipQ,[0,-leg.u,0])),a=add(k,rot(qm(hipQ,kneeQ),[0,-leg.l,0])),q=qm(qm(hipQ,kneeQ),ankleQ);
    contacts[leg.id]={center:add(a,rot(q,leg.sole)),normal:rot(q,up),ankle:a,knee:k,target:[...f.center],targetNormal:n,soleQ:q};
   }
   return {ok:true,rootY,rotations,contacts};
  }return {legs,solve};
 }return {create,rot};
}
const terrain = terrainModule();
export const createHorseTerrainSolver = terrain.create;
export const rotateHorseTerrainVector = terrain.rot;
