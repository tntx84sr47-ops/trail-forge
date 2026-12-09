import {faunaEyeAnchors} from "./fauna03-eye-geometry.mjs";
import {ageMapPoint} from "./fauna03-age-coat.mjs";
export function refitAgeEyes(source,mesh){
 if(source.kind!==mesh.kind||source.tier!==mesh.tier)throw Error("eye source");
 const profile=mesh.ageProfile,head=mesh.bones.findIndex(b=>b.name==="head"),out=[],bodyEnd=mesh.parts?.[0]?.count??mesh.indices.length/3;
 for(const a of faunaEyeAnchors(source)){
 const sign=a.side==="L"?-1:1,desired=ageMapPoint(a.surface,profile),[_,y,z]=desired;
 let best=-Infinity,sourceFace=-1;for(let i=0;i<bodyEnd*3;i+=3){const [p,q,t]=mesh.indices.slice(i,i+3).map(j=>mesh.positions.slice(j*3,j*3+3)),den=(q[2]-t[2])*(p[1]-t[1])+(t[1]-q[1])*(p[2]-t[2]);if(Math.abs(den)<1e-12)continue;const u=((q[2]-t[2])*(y-t[1])+(t[1]-q[1])*(z-t[2]))/den,v=((t[2]-p[2])*(y-t[1])+(p[1]-t[1])*(z-t[2]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-8)continue;let x=sign*(u*p[0]+v*q[0]+w*t[0]);if(x>best){best=x;sourceFace=i/3;}}
 if(sourceFace<0||best<=0)throw Error("age eye anchor");
 const surface=[best*sign,y,z],radius=a.radius*profile.scale*(mesh.stage==="juvenile"?1.16:1),center=surface.map((v,i)=>v-a.axis[i]*radius*.46);
 out.push({...a,head,sourceFace,surface,radius,center,localCenter:center.map((v,i)=>v-mesh.bones[head].pos[i]),ageStage:mesh.stage});
 }return out;
}
