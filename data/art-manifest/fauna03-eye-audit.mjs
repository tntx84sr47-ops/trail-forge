import {faunaEyeAnchors,buildFaunaEye} from "./fauna03-eye-geometry.mjs";
import {eyeVisibility} from "./fauna03-eye-visibility.mjs";
import {faunaEyeState,faunaEyeEligibility} from "./fauna03-eye-motion.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerCoatMesh} from "./fauna02-deer-coat-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {deerPose,deerSkin} from "./fauna02-deer-motion.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
export function auditEyes(d){
 let checks=0,visibilityFrames=0,rows=[];const ok=(x,msg)=>{checks++;if(!x)throw Error(msg);},sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 for(const [kind,build,pose,forage] of [["deer",t=>d.deerCoatMesh(d.buildDeer(t)),d.deerPose,"graze"],["boar",d.buildBoar,d.boarPose,"rooting"],["raccoon",d.buildRaccoon,d.raccoonPose,"sniff"]]){
 const m=build("near"),anchors=d.faunaEyeAnchors(m),mid=d.faunaEyeAnchors(build("mid"));ok(anchors.length===2&&mid.length===2,"bilateral");let minOpen=Infinity,maxClosed=0,maxHalf=0,tri=0;
 for(const a of anchors){ok(Math.abs(a.surface[0])>0&&a.head>=0,"anchor");for(const blink of [0,.25,.5,.75,1])for(const yaw of [-.18,0,.18]){const eye=d.buildFaunaEye(a,{blink,yaw,pitch:.05});tri=eye.indices.length/3;ok(tri<=500,"eye budget");ok(eye.parts.length===3,"material parts");for(let i=0;i<eye.positions.length;i+=3){ok(Math.abs(Math.hypot(...eye.normals.slice(i,i+3))-1)<1e-8,"normal");ok(eye.colors.slice(i,i+3).every(x=>x>=0&&x<=1),"color");}
 for(let i=0;i<eye.indices.length;i+=3){const [x,y,z]=eye.indices.slice(i,i+3).map(j=>eye.positions.slice(j*3,j*3+3)),n=cross(sub(y,x),sub(z,x));ok(Math.hypot(...n)>1e-12&&dot(n,sub(x,a.localCenter))>0,"face orientation");}}
 for(const [clip,ph] of [["idle",.2],["alert",.5],[forage,.5]]){const s=d.deerSkin(m,pose(m,clip,ph)),h=s.transforms[a.head],bind=m.bones[a.head].pos,cs=Math.cos(-h.a),sn=Math.sin(-h.a),positions=[];for(let i=0;i<s.positions.length;i+=3){const [x,y,z]=s.positions.slice(i,i+3).map((v,k)=>v-h.p[k]);positions.push(x+bind[0],y*cs-z*sn+bind[1],y*sn+z*cs+bind[2]);}const body={...m,positions};
 for(const [viewYaw,viewPitch] of [[-.35,0],[0,0],[.35,0],[0,.20],[0,-.20]])for(const yaw of [-.18,.18]){const opts={viewYaw,viewPitch,size:48},v=[0,.5,1].map(blink=>d.eyeVisibility(body,d.buildFaunaEye(a,{blink,yaw,pitch:.05}),opts).globe);visibilityFrames+=3;minOpen=Math.min(minOpen,v[0]);maxClosed=Math.max(maxClosed,v[2]);maxHalf=Math.max(maxHalf,v[1]/v[0]);ok(v[0]>400&&v[1]<v[0]*.7&&v[2]===0,"visibility "+kind+" "+a.side+" "+clip+" "+v);}}}
 for(let seed=0;seed<16;seed++)for(let cell=0;cell<20;cell++){const e=d.faunaEyeState(kind,0,{seed}),p=d.faunaEyeState(kind,cell*e.interval,{seed});ok(p.eventStart>=cell*e.interval+.399999&&p.eventStart+p.close+p.hold+p.open<(cell+1)*e.interval,"event window");for(const [t,v] of [[p.eventStart,0],[p.eventStart+p.close*.5,.5],[p.eventStart+p.close+p.hold*.5,1],[p.eventStart+p.close+p.hold+p.open,0]])ok(Math.abs(d.faunaEyeState(kind,t,{seed}).blink-v)<1e-8,"blink schedule");}
 for(const tier of ["near","mid","far","hidden"])for(const pixels of [0,239,240,800])ok(d.faunaEyeEligibility({tier,pixels}).enabled===(tier==="near"&&pixels>=240),"eligibility");
 rows.push({kind,minOpen,maxClosed,maxHalf,trianglesPerEye:tri,extraTriangles:2*tri,bodyTriangles:m.indices.length/3,totalTriangles:m.indices.length/3+2*tri});}
 return {checks,visibilityFrames,rows};
}
console.log(JSON.stringify(auditEyes({faunaEyeAnchors,buildFaunaEye,eyeVisibility,faunaEyeState,faunaEyeEligibility,buildDeer,deerCoatMesh,buildBoar,buildRaccoon,deerPose,boarPose,raccoonPose,deerSkin}),null,2));
