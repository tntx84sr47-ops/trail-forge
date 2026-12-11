import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {makeAgeFauna} from "./fauna03-age-gltf.mjs";
import {ageNormalizedMesh,agePose,ageClips} from "./fauna03-age-motion.mjs";
import {ageMapPoint} from "./fauna03-age-coat.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
import {deerSkin} from "./fauna02-deer-motion.mjs";
import {refitAgeEyes} from "./fauna03-age-eyes.mjs";
import {eyeVisibility} from "./fauna03-eye-visibility.mjs";
import {buildFaunaEye} from "./fauna03-eye-geometry.mjs";
export function auditAgeGeometry(d){
 const stages=["adultFemale","adultMale","juvenile"],rows=[];let checks=0,poses=0,crossingFrames=0,eyeFrames=0,terrainPoses=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m);},dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
 for(const [kind,build] of [["deer",d.buildDeer],["boar",d.buildBoar],["raccoon",d.buildRaccoon]])for(const tier of ["near","mid"])for(const stage of stages){
 const source=build(tier),m=d.makeAgeFauna(kind,tier,stage),n=d.ageNormalizedMesh(m),parts=m.parts?m.parts.map(q=>({...m,indices:m.indices.slice(q.start*3,(q.start+q.count)*3)})):[m],height=Math.max(...m.positions.filter((_,i)=>i%3===1));let maxPen=0,maxFK=0,maxDrift=0,maxRoundtrip=0,maxClosed=0,minOpen=Infinity;
 ok(m.bones.length===source.bones.length,"rig");
 for(let i=0;i<m.ageSourceVertices.length;i++){const j=m.ageSourceVertices[i],p=source.positions.slice(j*3,j*3+3),v=m.positions.slice(i*3,i*3+3),mapped=d.ageMapPoint(p,m.ageProfile),inverse=d.ageMapPoint(v,m.ageProfile,true);maxRoundtrip=Math.max(maxRoundtrip,dist(v,mapped),dist(p,inverse));ok(dist(v,mapped)<1e-10&&dist(p,inverse)<1e-10,"age mapping");ok(m.joints.slice(i*4,i*4+4).every((v,k)=>v===source.joints[j*4+k])&&m.weights.slice(i*4,i*4+4).every((v,k)=>v===source.weights[j*4+k]),"skin parity");}
 for(let i=0;i<m.positions.length/3;i++){ok(m.positions.slice(i*3,i*3+3).every(Number.isFinite)&&Math.abs(Math.hypot(...m.normals.slice(i*3,i*3+3))-1)<1e-8,"vertex");ok(Math.abs(m.weights.slice(i*4,i*4+4).reduce((s,v)=>s+v,0)-1)<1e-8,"weights");}
 for(const part of parts){const e=new Map(),ids=new Set(part.indices);for(let i=0;i<part.indices.length;i+=3)for(let k=0;k<3;k++){const a=part.indices[i+k],b=part.indices[i+(k+1)%3],key=Math.min(a,b)+":"+Math.max(a,b),v=e.get(key)??[0,0];v[0]++;v[1]+=a<b?1:-1;e.set(key,v);}for(const v of e.values())ok(v[0]===2&&v[1]===0,"manifold");ok(ids.size-e.size+part.indices.length/3===2,"Euler");ok(d.deerCrossings(part,m.positions).length===0,"bind crossing");}
 ok((kind==="deer"&&stage==="adultMale")?parts.length===7:(kind==="boar"&&stage!=="juvenile")?parts.length===3:parts.length===1,"component policy");
 // The head-root of each main antler is inside the body section on its x ray.
 if(kind==="deer"&&stage==="adultMale"){const h=m.bones.find(b=>b.name==="head").pos,s=m.ageProfile.scale,y=h[1]+.085*s,z=h[2]-.025*s,x=.065*s,hits=[];for(let i=0;i<m.parts[0].count*3;i+=3){const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.positions.slice(j*3,j*3+3)),den=(b[2]-c[2])*(a[1]-c[1])+(c[1]-b[1])*(a[2]-c[2]);if(Math.abs(den)<1e-12)continue;let u=((b[2]-c[2])*(y-c[1])+(c[1]-b[1])*(z-c[2]))/den,v=((c[2]-a[2])*(y-c[1])+(a[1]-c[1])*(z-c[2]))/den,w=1-u-v;if(Math.min(u,v,w)>=-1e-9)hits.push(u*a[0]+v*b[0]+w*c[0]);}ok(Math.min(...hits)<-x&&Math.max(...hits)>x,"antler root seated");}
 const verify=(clip,phase,terrain,probe,prev)=>{const base=d.agePose(m,clip,phase,{normalized:n}),worldZ=phase*base.speed*base.period,p=d.agePose(m,clip,phase,{normalized:n,height:terrain,worldZ}),s=d.deerSkin(m,p);poses++;ok(p.period>0&&p.speed>=0&&p.angles.every(Number.isFinite),"pose");let pen=0;for(let j=0;j<s.positions.length;j+=3)pen=Math.max(pen,terrain(s.positions[j],s.positions[j+2]+worldZ)-s.positions[j+1]);maxPen=Math.max(maxPen,pen);ok(pen<1e-7,"penetration "+kind+" "+stage+" "+tier+" "+clip+" "+pen);
 for(const t of p.targets){const fk=dist(s.transforms[m.legs[t.leg].hoof].p,t.position);maxFK=Math.max(maxFK,fk,t.error);ok(fk<1e-7&&t.error<1e-7,"FK");const old=prev?.targets[t.leg];if(old?.stance&&t.stance&&t.phase>old.phase&&p.speed>0){const drift=Math.abs((t.position[2]+worldZ)-(old.position[2]+prev.worldZ));maxDrift=Math.max(maxDrift,drift);ok(drift<1e-7,"stance drift");}}
 if(probe){crossingFrames++;for(const part of parts)ok(d.deerCrossings(part,s.positions).length===0,"pose crossing "+kind+" "+stage+" "+tier+" "+clip);}
 return {...p,worldZ};};
 for(const clip of d.ageClips[kind]){let prev=null;for(let i=0;i<96;i++)prev=verify(clip,i/96,()=>0,i%4===0,prev);}
 for(const terrain of [(x,z)=>.06*z,(x,z)=>-.06*z,(x,z)=>.009*Math.sin(5*z)])for(const clip of ["walk","trot",kind==="deer"?"gallop":"run"]){let prev=null;for(let i=0;i<48;i++){prev=verify(clip,i/48,terrain,i%4===0,prev);terrainPoses++;}}
 for(const a of d.refitAgeEyes(source,m))for(const viewYaw of [-.35,0,.35]){const o=d.eyeVisibility(m,d.buildFaunaEye(a),{viewYaw,size:48}).globe,c=d.eyeVisibility(m,d.buildFaunaEye(a,{blink:1}),{viewYaw,size:48}).globe;eyeFrames+=2;maxClosed=Math.max(maxClosed,c);minOpen=Math.min(minOpen,o);ok(o>400&&c===0,"eye visibility");}
 rows.push({kind,tier,stage,height,triangles:m.indices.length/3,parts:parts.length,maxPen,maxFK,maxDrift,maxRoundtrip,minOpen,maxClosed});
 }return {checks,poses,crossingFrames,terrainPoses,eyeFrames,rows};
}
console.log(JSON.stringify(auditAgeGeometry({buildDeer,buildBoar,buildRaccoon,makeAgeFauna,ageNormalizedMesh,ageMapPoint,deerCrossings,agePose,deerSkin,ageClips,refitAgeEyes,eyeVisibility,buildFaunaEye}),null,2));
